import {
  collection,
  doc,
  getDoc,
  onSnapshot,
  orderBy,
  query,
  setDoc,
  updateDoc,
  deleteDoc,
  writeBatch,
} from 'firebase/firestore';
import {
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signOut,
  User,
} from 'firebase/auth';
import { auth, db, isFirebaseConfigured } from './firebase';
import {
  CartItem,
  CustomerNoteRecord,
  CustomerSummary,
  CustomerTag,
  Order,
  OrderStatus,
  Product,
  StoreSettings,
} from '../types';
import { DEFAULT_STORE_SETTINGS, SEED_PRODUCTS } from '../data/seedProducts';
import { SEED_ORDERS } from '../data/seedOrders';
import { normalizePhone } from './format';

const STORAGE_KEYS = {
  products: 'zarmall_products_v2',
  orders: 'zarmall_orders_v2',
  customerNotes: 'zarmall_customer_notes_v1',
  settings: 'zarmall_settings_v2',
  demoAdmin: 'zarmall_demo_admin_v1',
};

const listeners = new Set<() => void>();
function emitLocalChange() {
  listeners.forEach((fn) => fn());
}

function readLocal<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeLocal<T>(key: string, value: T): void {
  localStorage.setItem(key, JSON.stringify(value));
  emitLocalChange();
}

function ensureLocalSeeded() {
  if (!localStorage.getItem(STORAGE_KEYS.products)) {
    localStorage.setItem(STORAGE_KEYS.products, JSON.stringify(SEED_PRODUCTS));
  }
  if (!localStorage.getItem(STORAGE_KEYS.orders)) {
    localStorage.setItem(STORAGE_KEYS.orders, JSON.stringify(SEED_ORDERS));
  }
  if (!localStorage.getItem(STORAGE_KEYS.settings)) {
    localStorage.setItem(STORAGE_KEYS.settings, JSON.stringify(DEFAULT_STORE_SETTINGS));
  }
}

export function generateOrderNumber(): string {
  const year = new Date().getFullYear();
  const suffix = Math.floor(1000 + Math.random() * 9000);
  return `ZRM-${year}-${suffix}`;
}

// ==================== PRODUCTS ====================

export function subscribeProducts(onData: (products: Product[]) => void): () => void {
  if (isFirebaseConfigured && db) {
    const q = query(collection(db, 'products'), orderBy('createdAt', 'asc'));
    return onSnapshot(
      q,
      (snap) => {
        if (snap.empty) {
          onData(SEED_PRODUCTS);
        } else {
          onData(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Product, 'id'>) })));
        }
      },
      () => onData(SEED_PRODUCTS)
    );
  }

  ensureLocalSeeded();
  const push = () => onData(readLocal<Product[]>(STORAGE_KEYS.products, SEED_PRODUCTS));
  push();
  listeners.add(push);
  return () => listeners.delete(push);
}

/** Recursively strip `undefined` properties because Firestore rejects undefined field values */
function stripUndefined<T>(value: T): T {
  if (Array.isArray(value)) {
    return value.map((item) => stripUndefined(item)) as unknown as T;
  }
  if (value !== null && typeof value === 'object') {
    const clean: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (v !== undefined) {
        clean[k] = stripUndefined(v);
      }
    }
    return clean as T;
  }
  return value;
}

export async function saveProduct(product: Product): Promise<void> {
  const cleanProduct = stripUndefined(product);
  if (isFirebaseConfigured && db) {
    await setDoc(doc(db, 'products', cleanProduct.id), cleanProduct, { merge: true });
    return;
  }
  ensureLocalSeeded();
  const list = readLocal<Product[]>(STORAGE_KEYS.products, SEED_PRODUCTS);
  const idx = list.findIndex((p) => p.id === cleanProduct.id);
  if (idx >= 0) {
    list[idx] = cleanProduct;
  } else {
    list.unshift(cleanProduct);
  }
  writeLocal(STORAGE_KEYS.products, list);
}

export async function deleteProduct(productId: string): Promise<void> {
  if (isFirebaseConfigured && db) {
    await deleteDoc(doc(db, 'products', productId));
    return;
  }
  ensureLocalSeeded();
  const list = readLocal<Product[]>(STORAGE_KEYS.products, SEED_PRODUCTS).filter(
    (p) => p.id !== productId
  );
  writeLocal(STORAGE_KEYS.products, list);
}

export async function seedProductsToFirebase(): Promise<number> {
  if (!isFirebaseConfigured || !db) return 0;
  const batch = writeBatch(db);
  for (const product of SEED_PRODUCTS) {
    batch.set(doc(db, 'products', product.id), stripUndefined(product), { merge: true });
  }
  await batch.commit();
  return SEED_PRODUCTS.length;
}

// ==================== ORDERS ====================

export interface PlaceOrderInput {
  customerName: string;
  phone: string;
  city: string;
  address: string;
  deliveryNote?: string;
  items: CartItem[];
  subtotal: number;
  deliveryFee: number;
  total: number;
}

export async function createOrder(input: PlaceOrderInput): Promise<Order> {
  const now = new Date().toISOString();
  const id = `ord-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  const sanitizedItems: CartItem[] = input.items.map((item) =>
    stripUndefined({
      productId: item.productId,
      sku: item.sku,
      name: item.name,
      category: item.category,
      price: item.price,
      image: item.image,
      ...(item.colorName ? { colorName: item.colorName } : {}),
      ...(item.colorHex ? { colorHex: item.colorHex } : {}),
      quantity: item.quantity,
    })
  );

  const order: Order = stripUndefined({
    id,
    orderNumber: generateOrderNumber(),
    customerName: input.customerName.trim(),
    phone: input.phone.trim(),
    normalizedPhone: normalizePhone(input.phone),
    city: input.city.trim(),
    address: input.address.trim(),
    deliveryNote: input.deliveryNote?.trim() || '',
    items: sanitizedItems,
    subtotal: input.subtotal,
    deliveryFee: input.deliveryFee,
    total: input.total,
    paymentMethod: 'COD',
    status: 'pending',
    adminNotes: '',
    createdAt: now,
    updatedAt: now,
  });

  if (isFirebaseConfigured && db) {
    const batch = writeBatch(db);
    batch.set(doc(db, 'orders', order.id), stripUndefined(order));
    // Non-PII public tracking mirror (no phone or street address exposed)
    batch.set(
      doc(db, 'orderTracking', order.orderNumber),
      stripUndefined({
        orderNumber: order.orderNumber,
        city: order.city,
        status: order.status,
        total: order.total,
        items: sanitizedItems.map((i) => ({
          name: i.name,
          colorName: i.colorName || '',
          quantity: i.quantity,
          price: i.price,
        })),
        courierName: '',
        trackingNumber: '',
        createdAt: order.createdAt,
        updatedAt: order.updatedAt,
      })
    );
    await batch.commit();
    return order;
  }

  ensureLocalSeeded();
  const orders = readLocal<Order[]>(STORAGE_KEYS.orders, SEED_ORDERS);
  orders.unshift(order);
  writeLocal(STORAGE_KEYS.orders, orders);
  return order;
}

export function subscribeOrders(onData: (orders: Order[]) => void): () => void {
  if (isFirebaseConfigured && db) {
    const q = query(collection(db, 'orders'), orderBy('createdAt', 'desc'));
    return onSnapshot(
      q,
      (snap) => {
        onData(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Order, 'id'>) })));
      },
      () => onData([])
    );
  }

  ensureLocalSeeded();
  const push = () => {
    const orders = readLocal<Order[]>(STORAGE_KEYS.orders, SEED_ORDERS).sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
    onData(orders);
  };
  push();
  listeners.add(push);
  return () => listeners.delete(push);
}

export async function updateOrder(
  orderId: string,
  updates: Partial<Pick<Order, 'status' | 'adminNotes' | 'courierName' | 'trackingNumber'>>,
  orderNumber?: string
): Promise<void> {
  const payload = stripUndefined({
    ...updates,
    updatedAt: new Date().toISOString(),
  });

  if (isFirebaseConfigured && db) {
    await updateDoc(doc(db, 'orders', orderId), payload);
    if (orderNumber) {
      const trackingPatch: Record<string, string> = { updatedAt: payload.updatedAt };
      if (updates.status !== undefined) trackingPatch.status = updates.status;
      if (updates.courierName !== undefined) trackingPatch.courierName = updates.courierName;
      if (updates.trackingNumber !== undefined)
        trackingPatch.trackingNumber = updates.trackingNumber;
      await setDoc(doc(db, 'orderTracking', orderNumber), trackingPatch, { merge: true });
    }
    return;
  }

  ensureLocalSeeded();
  const orders = readLocal<Order[]>(STORAGE_KEYS.orders, SEED_ORDERS);
  const idx = orders.findIndex((o) => o.id === orderId);
  if (idx >= 0) {
    orders[idx] = { ...orders[idx], ...payload };
    writeLocal(STORAGE_KEYS.orders, orders);
  }
}

export async function bulkUpdateOrders(
  targetOrders: Pick<Order, 'id' | 'orderNumber'>[],
  updates: Partial<Pick<Order, 'status' | 'courierName' | 'adminNotes'>>
): Promise<void> {
  if (targetOrders.length === 0) return;
  const now = new Date().toISOString();
  const payload = stripUndefined({ ...updates, updatedAt: now });

  if (isFirebaseConfigured && db) {
    // Chunk in batches of 200 (2 writes per order = 400 ops, safely below Firestore's 500-op batch limit)
    for (let i = 0; i < targetOrders.length; i += 200) {
      const slice = targetOrders.slice(i, i + 200);
      const batch = writeBatch(db);
      for (const ord of slice) {
        batch.update(doc(db, 'orders', ord.id), payload);
        const trackingPatch: Record<string, string> = { updatedAt: now };
        if (updates.status !== undefined) trackingPatch.status = updates.status;
        if (updates.courierName !== undefined) trackingPatch.courierName = updates.courierName;
        batch.set(doc(db, 'orderTracking', ord.orderNumber), trackingPatch, { merge: true });
      }
      await batch.commit();
    }
    return;
  }

  ensureLocalSeeded();
  const idSet = new Set(targetOrders.map((o) => o.id));
  const all = readLocal<Order[]>(STORAGE_KEYS.orders, SEED_ORDERS).map((ord) =>
    idSet.has(ord.id) ? { ...ord, ...payload } : ord
  );
  writeLocal(STORAGE_KEYS.orders, all);
}

export async function lookupCustomerOrders(queryText: string): Promise<Order[]> {
  const trimmed = queryText.trim();
  if (!trimmed) return [];

  const orderCode = trimmed.toUpperCase();

  if (isFirebaseConfigured && db) {
    const snap = await getDoc(doc(db, 'orderTracking', orderCode));
    if (!snap.exists()) return [];
    const data = snap.data() as {
      orderNumber: string;
      city: string;
      status: OrderStatus;
      total: number;
      items: CartItem[];
      courierName?: string;
      trackingNumber?: string;
      createdAt: string;
      updatedAt: string;
    };
    return [
      {
        id: data.orderNumber,
        orderNumber: data.orderNumber,
        customerName: '',
        phone: '',
        normalizedPhone: '',
        city: data.city,
        address: '',
        items: data.items ?? [],
        subtotal: data.total,
        deliveryFee: 0,
        total: data.total,
        paymentMethod: 'COD',
        status: data.status,
        courierName: data.courierName,
        trackingNumber: data.trackingNumber,
        createdAt: data.createdAt,
        updatedAt: data.updatedAt,
      },
    ];
  }

  ensureLocalSeeded();
  const normalized = normalizePhone(trimmed);
  const isOrderCode = /^zrm-/i.test(trimmed);
  const orders = readLocal<Order[]>(STORAGE_KEYS.orders, SEED_ORDERS);
  return orders
    .filter((o) =>
      isOrderCode
        ? o.orderNumber.toLowerCase() === trimmed.toLowerCase()
        : o.normalizedPhone === normalized
    )
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
}

// ==================== CUSTOMERS ====================

export function subscribeCustomerNotes(
  onData: (notes: Record<string, CustomerNoteRecord>) => void
): () => void {
  if (isFirebaseConfigured && db) {
    return onSnapshot(
      collection(db, 'customerNotes'),
      (snap) => {
        const map: Record<string, CustomerNoteRecord> = {};
        snap.docs.forEach((d) => {
          map[d.id] = d.data() as CustomerNoteRecord;
        });
        onData(map);
      },
      () => onData({})
    );
  }

  const push = () =>
    onData(readLocal<Record<string, CustomerNoteRecord>>(STORAGE_KEYS.customerNotes, {}));
  push();
  listeners.add(push);
  return () => listeners.delete(push);
}

export async function saveCustomerNote(
  normalizedPhone: string,
  tag: CustomerTag,
  note: string
): Promise<void> {
  const record: CustomerNoteRecord = {
    normalizedPhone,
    tag,
    note: note.trim(),
    updatedAt: new Date().toISOString(),
  };

  if (isFirebaseConfigured && db) {
    await setDoc(doc(db, 'customerNotes', normalizedPhone), record, { merge: true });
    return;
  }

  const existing = readLocal<Record<string, CustomerNoteRecord>>(STORAGE_KEYS.customerNotes, {});
  existing[normalizedPhone] = record;
  writeLocal(STORAGE_KEYS.customerNotes, existing);
}

export function deriveCustomers(
  orders: Order[],
  notesMap: Record<string, CustomerNoteRecord>
): CustomerSummary[] {
  const byPhone = new Map<string, Order[]>();
  for (const order of orders) {
    const key = order.normalizedPhone || normalizePhone(order.phone);
    const list = byPhone.get(key) ?? [];
    list.push(order);
    byPhone.set(key, list);
  }

  const customers: CustomerSummary[] = [];

  for (const [phoneKey, custOrders] of byPhone.entries()) {
    const sorted = [...custOrders].sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
    const latest = sorted[0];
    const earliest = sorted[sorted.length - 1];

    const deliveredOrders = sorted.filter((o) => o.status === 'delivered').length;
    const cancelledOrReturned = sorted.filter(
      (o) => o.status === 'cancelled' || o.status === 'returned'
    ).length;
    const totalSpent = sorted
      .filter((o) => o.status !== 'cancelled' && o.status !== 'returned')
      .reduce((sum, o) => sum + o.total, 0);

    let autoTag: CustomerTag = 'New';
    if (cancelledOrReturned > 0 && deliveredOrders === 0) {
      autoTag = 'Caution';
    } else if (totalSpent >= 15000 || deliveredOrders >= 3) {
      autoTag = 'VIP';
    } else if (sorted.length >= 2) {
      autoTag = 'Repeat';
    } else if (deliveredOrders >= 1) {
      autoTag = 'Verified';
    }

    const saved = notesMap[phoneKey];

    customers.push({
      normalizedPhone: phoneKey,
      phone: latest.phone,
      name: latest.customerName,
      city: latest.city,
      latestAddress: latest.address,
      totalOrders: sorted.length,
      deliveredOrders,
      cancelledOrReturned,
      totalSpent,
      lastOrderDate: latest.createdAt,
      firstOrderDate: earliest.createdAt,
      tag: saved?.tag ?? autoTag,
      note: saved?.note ?? '',
      orders: sorted,
    });
  }

  return customers.sort((a, b) => b.totalSpent - a.totalSpent);
}

// ==================== SETTINGS ====================

export function subscribeSettings(onData: (settings: StoreSettings) => void): () => void {
  if (isFirebaseConfigured && db) {
    return onSnapshot(
      doc(db, 'config', 'store'),
      (snap) => {
        if (snap.exists()) {
          onData({ ...DEFAULT_STORE_SETTINGS, ...(snap.data() as Partial<StoreSettings>) });
        } else {
          onData(DEFAULT_STORE_SETTINGS);
        }
      },
      () => onData(DEFAULT_STORE_SETTINGS)
    );
  }

  ensureLocalSeeded();
  const push = () =>
    onData({
      ...DEFAULT_STORE_SETTINGS,
      ...readLocal<Partial<StoreSettings>>(STORAGE_KEYS.settings, DEFAULT_STORE_SETTINGS),
    });
  push();
  listeners.add(push);
  return () => listeners.delete(push);
}

export async function saveSettings(settings: StoreSettings): Promise<void> {
  if (isFirebaseConfigured && db) {
    await setDoc(doc(db, 'config', 'store'), settings, { merge: true });
    return;
  }
  writeLocal(STORAGE_KEYS.settings, settings);
}

// ==================== ADMIN AUTH ====================

export interface AdminUser {
  email: string;
  mode: 'firebase' | 'demo';
}

export function subscribeAdminAuth(onChange: (user: AdminUser | null) => void): () => void {
  if (isFirebaseConfigured && auth) {
    return onAuthStateChanged(auth, (fbUser: User | null) => {
      if (fbUser) {
        onChange({ email: fbUser.email || 'admin@zarmall.pk', mode: 'firebase' });
      } else {
        onChange(null);
      }
    });
  }

  const push = () => {
    const email = localStorage.getItem(STORAGE_KEYS.demoAdmin);
    onChange(email ? { email, mode: 'demo' } : null);
  };
  push();
  listeners.add(push);
  return () => listeners.delete(push);
}

export async function signInAdmin(email: string, password: string): Promise<void> {
  if (isFirebaseConfigured && auth) {
    await signInWithEmailAndPassword(auth, email.trim(), password);
    return;
  }
  // Demo mode: accept default credentials or any non-empty password so user can immediately explore
  if (!email.trim() || !password.trim()) {
    throw new Error('Please enter both email and password.');
  }
  localStorage.setItem(STORAGE_KEYS.demoAdmin, email.trim());
  emitLocalChange();
}

export async function signOutAdmin(): Promise<void> {
  if (isFirebaseConfigured && auth) {
    await signOut(auth);
    return;
  }
  localStorage.removeItem(STORAGE_KEYS.demoAdmin);
  emitLocalChange();
}

export function getStatusLabel(status: OrderStatus): string {
  return status.charAt(0).toUpperCase() + status.slice(1);
}
