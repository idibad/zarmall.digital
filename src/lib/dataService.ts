import { deleteApp, initializeApp } from 'firebase/app';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  orderBy,
  query,
  setDoc,
  updateDoc,
  deleteDoc,
  writeBatch,
} from 'firebase/firestore';
import {
  createUserWithEmailAndPassword,
  inMemoryPersistence,
  initializeAuth,
  onAuthStateChanged,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signOut,
  updateProfile,
  User,
} from 'firebase/auth';
import { auth, db, firebaseConfig, isFirebaseConfigured } from './firebase';
import {
  CartItem,
  Coupon,
  CustomerNoteRecord,
  CustomerSummary,
  CustomerTag,
  DashboardUser,
  Order,
  OrderStatus,
  Product,
  StoreSettings,
  TeamRole,
} from '../types';
import { DEFAULT_STORE_SETTINGS, SEED_PRODUCTS } from '../data/seedProducts';
import { SEED_ORDERS } from '../data/seedOrders';
import { normalizePhone } from './format';

const STORAGE_KEYS = {
  products: 'zarmall_products_v3',
  orders: 'zarmall_orders_v2',
  coupons: 'zarmall_coupons_v1',
  customerNotes: 'zarmall_customer_notes_v1',
  settings: 'zarmall_settings_v2',
  demoAdmin: 'zarmall_demo_admin_v1',
  demoUsers: 'zarmall_demo_users_v1',
};

export const SEED_COUPONS: Coupon[] = [
  {
    id: 'ZARMALL10',
    code: 'ZARMALL10',
    promoterName: 'Store Welcome Promo',
    promoterPhone: '0341-8126442',
    discountType: 'percent',
    discountValue: 10,
    minOrderAmount: 1500,
    commissionType: 'percent',
    commissionValue: 0,
    active: true,
    notes: '10% off storewide welcome code (no external commission).',
    createdAt: '2026-11-01T09:00:00Z',
    updatedAt: '2026-11-01T09:00:00Z',
  },
  {
    id: 'AYESHA10',
    code: 'AYESHA10',
    promoterName: 'Ayesha Home Finds',
    promoterPhone: '0321-8451920',
    discountType: 'percent',
    discountValue: 10,
    minOrderAmount: 2000,
    commissionType: 'percent',
    commissionValue: 8,
    active: true,
    notes: 'Instagram partner code — 10% customer discount, 8% partner commission.',
    createdAt: '2026-11-10T09:00:00Z',
    updatedAt: '2026-11-10T09:00:00Z',
  },
];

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
  if (!localStorage.getItem(STORAGE_KEYS.coupons)) {
    localStorage.setItem(STORAGE_KEYS.coupons, JSON.stringify(SEED_COUPONS));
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
    const firestore = db;
    const q = query(collection(firestore, 'products'), orderBy('createdAt', 'asc'));
    return onSnapshot(
      q,
      async (snap) => {
        if (!snap.empty) {
          onData(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Product, 'id'>) })));
          return;
        }
        // Only fall back to seed products if the catalog has never been initialized in Firestore
        try {
          const metaSnap = await getDoc(doc(firestore, 'config', 'catalog'));
          if (metaSnap.exists() && metaSnap.data()?.initialized) {
            onData([]);
          } else {
            onData(SEED_PRODUCTS);
          }
        } catch {
          onData(SEED_PRODUCTS);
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
    const firestore = db;
    const existing = await getDocs(collection(firestore, 'products'));
    const batch = writeBatch(firestore);
    // If catalog wasn't synced yet, materialize the seed catalog alongside the edited/added product
    if (existing.empty) {
      for (const seed of SEED_PRODUCTS) {
        if (seed.id !== cleanProduct.id) {
          batch.set(doc(firestore, 'products', seed.id), stripUndefined(seed), { merge: true });
        }
      }
    }
    batch.set(doc(firestore, 'products', cleanProduct.id), cleanProduct, { merge: true });
    batch.set(
      doc(firestore, 'config', 'catalog'),
      { initialized: true, updatedAt: new Date().toISOString() },
      { merge: true }
    );
    await batch.commit();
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
    const firestore = db;
    const existing = await getDocs(collection(firestore, 'products'));
    const batch = writeBatch(firestore);
    if (existing.empty) {
      // Store was displaying SEED_PRODUCTS before initial sync:
      // write all other seed items so this product is permanently removed
      for (const seed of SEED_PRODUCTS) {
        if (seed.id !== productId) {
          batch.set(doc(firestore, 'products', seed.id), stripUndefined(seed));
        }
      }
    } else {
      batch.delete(doc(firestore, 'products', productId));
    }
    batch.set(
      doc(firestore, 'config', 'catalog'),
      { initialized: true, updatedAt: new Date().toISOString() },
      { merge: true }
    );
    await batch.commit();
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
  const firestore = db;
  // Write in chunks of 200 to stay comfortably under Firestore's 500-op batch limit
  for (let i = 0; i < SEED_PRODUCTS.length; i += 200) {
    const batch = writeBatch(firestore);
    for (const product of SEED_PRODUCTS.slice(i, i + 200)) {
      batch.set(doc(firestore, 'products', product.id), stripUndefined(product), { merge: true });
    }
    if (i + 200 >= SEED_PRODUCTS.length) {
      batch.set(
        doc(firestore, 'config', 'catalog'),
        { initialized: true, updatedAt: new Date().toISOString() },
        { merge: true }
      );
    }
    await batch.commit();
  }
  return SEED_PRODUCTS.length;
}

/** Updates ONLY name, subtitle & description of existing Firestore products that match SEED_PRODUCTS (never restores deleted products). */
export async function syncSeoProductNamesToFirebase(): Promise<number> {
  if (!isFirebaseConfigured || !db) return 0;
  const firestore = db;
  const existingSnap = await getDocs(collection(firestore, 'products'));
  if (existingSnap.empty) {
    return seedProductsToFirebase();
  }
  const seedMap = new Map(SEED_PRODUCTS.map((p) => [p.id, p]));
  const batch = writeBatch(firestore);
  let updated = 0;
  existingSnap.docs.forEach((docSnap) => {
    const seed = seedMap.get(docSnap.id);
    if (seed) {
      batch.update(doc(firestore, 'products', docSnap.id), {
        name: seed.name,
        subtitle: seed.subtitle,
        description: seed.description,
      });
      updated++;
    }
  });
  if (updated > 0) {
    await batch.commit();
  }
  return updated;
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
  discountAmount?: number;
  couponCode?: string;
  promoterName?: string;
  promoterPhone?: string;
  commissionAmount?: number;
  deliveryFee: number;
  total: number;
}

export function calculateCouponAmounts(
  coupon: Coupon,
  subtotal: number
): { discountAmount: number; commissionAmount: number } {
  const rawDiscount =
    coupon.discountType === 'percent'
      ? Math.round((subtotal * coupon.discountValue) / 100)
      : Math.round(coupon.discountValue);
  const discountAmount = Math.max(0, Math.min(subtotal, rawDiscount));
  const netAfterDiscount = Math.max(0, subtotal - discountAmount);

  const rawCommission =
    coupon.commissionType === 'percent'
      ? Math.round((netAfterDiscount * coupon.commissionValue) / 100)
      : Math.round(coupon.commissionValue);
  const commissionAmount = Math.max(0, rawCommission);

  return { discountAmount, commissionAmount };
}

export async function validateCouponCode(
  rawCode: string,
  subtotal: number
): Promise<
  | { valid: true; coupon: Coupon; discountAmount: number; commissionAmount: number }
  | { valid: false; error: string }
> {
  const code = rawCode.trim().toUpperCase().replace(/\s+/g, '');
  if (!code) {
    return { valid: false, error: 'Please enter a coupon code.' };
  }

  let coupon: Coupon | null = null;
  if (isFirebaseConfigured && db) {
    const snap = await getDoc(doc(db, 'coupons', code));
    if (snap.exists()) {
      coupon = { id: snap.id, ...(snap.data() as Omit<Coupon, 'id'>) };
    }
  } else {
    ensureLocalSeeded();
    const list = readLocal<Coupon[]>(STORAGE_KEYS.coupons, SEED_COUPONS);
    coupon = list.find((c) => c.code.toUpperCase() === code) ?? null;
  }

  if (!coupon) {
    return { valid: false, error: `Coupon "${code}" was not found.` };
  }
  if (!coupon.active) {
    return { valid: false, error: `Coupon "${code}" is currently inactive.` };
  }
  if (coupon.expiresAt) {
    const endOfExpiryDay = new Date(`${coupon.expiresAt}T23:59:59`);
    if (!Number.isNaN(endOfExpiryDay.getTime()) && Date.now() > endOfExpiryDay.getTime()) {
      return { valid: false, error: `Coupon "${code}" has expired.` };
    }
  }
  if (coupon.minOrderAmount && subtotal < coupon.minOrderAmount) {
    return {
      valid: false,
      error: `Minimum order of Rs. ${coupon.minOrderAmount.toLocaleString('en-PK')} required for ${code}.`,
    };
  }

  const { discountAmount, commissionAmount } = calculateCouponAmounts(coupon, subtotal);
  return { valid: true, coupon, discountAmount, commissionAmount };
}

export function subscribeCoupons(onData: (coupons: Coupon[]) => void): () => void {
  if (isFirebaseConfigured && db) {
    const q = query(collection(db, 'coupons'), orderBy('createdAt', 'desc'));
    return onSnapshot(
      q,
      (snap) => {
        onData(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Coupon, 'id'>) })));
      },
      () => onData([])
    );
  }

  ensureLocalSeeded();
  const push = () => {
    const list = readLocal<Coupon[]>(STORAGE_KEYS.coupons, SEED_COUPONS).sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
    onData(list);
  };
  push();
  listeners.add(push);
  return () => listeners.delete(push);
}

export async function saveCoupon(coupon: Coupon): Promise<void> {
  const normalizedCode = coupon.code.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '');
  if (!normalizedCode) throw new Error('Coupon code must contain letters or numbers.');

  const cleanCoupon: Coupon = stripUndefined({
    ...coupon,
    id: normalizedCode,
    code: normalizedCode,
    promoterName: coupon.promoterName.trim() || 'Store Promo',
    promoterPhone: coupon.promoterPhone?.trim() || undefined,
    notes: coupon.notes?.trim() || undefined,
    expiresAt: coupon.expiresAt?.trim() || undefined,
    updatedAt: new Date().toISOString(),
  });

  if (isFirebaseConfigured && db) {
    await setDoc(doc(db, 'coupons', cleanCoupon.id), cleanCoupon, { merge: true });
    return;
  }

  ensureLocalSeeded();
  const list = readLocal<Coupon[]>(STORAGE_KEYS.coupons, SEED_COUPONS);
  const idx = list.findIndex((c) => c.id === cleanCoupon.id);
  if (idx >= 0) {
    list[idx] = cleanCoupon;
  } else {
    list.unshift(cleanCoupon);
  }
  writeLocal(STORAGE_KEYS.coupons, list);
}

export async function deleteCoupon(codeId: string): Promise<void> {
  if (isFirebaseConfigured && db) {
    await deleteDoc(doc(db, 'coupons', codeId));
    return;
  }
  ensureLocalSeeded();
  const list = readLocal<Coupon[]>(STORAGE_KEYS.coupons, SEED_COUPONS).filter(
    (c) => c.id !== codeId
  );
  writeLocal(STORAGE_KEYS.coupons, list);
}

export async function markOrdersCommissionPaid(
  orderIds: string[],
  paid: boolean
): Promise<void> {
  if (orderIds.length === 0) return;
  const now = new Date().toISOString();

  if (isFirebaseConfigured && db) {
    for (let i = 0; i < orderIds.length; i += 400) {
      const batch = writeBatch(db);
      for (const id of orderIds.slice(i, i + 400)) {
        batch.update(doc(db, 'orders', id), { commissionPaid: paid, updatedAt: now });
      }
      await batch.commit();
    }
    return;
  }

  ensureLocalSeeded();
  const setIds = new Set(orderIds);
  const all = readLocal<Order[]>(STORAGE_KEYS.orders, SEED_ORDERS).map((o) =>
    setIds.has(o.id) ? { ...o, commissionPaid: paid, updatedAt: now } : o
  );
  writeLocal(STORAGE_KEYS.orders, all);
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
    ...(input.discountAmount && input.discountAmount > 0
      ? { discountAmount: input.discountAmount }
      : {}),
    ...(input.couponCode ? { couponCode: input.couponCode } : {}),
    ...(input.promoterName ? { promoterName: input.promoterName } : {}),
    ...(input.promoterPhone ? { promoterPhone: input.promoterPhone } : {}),
    ...(input.commissionAmount && input.commissionAmount > 0
      ? { commissionAmount: input.commissionAmount, commissionPaid: false }
      : {}),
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
  updates: Partial<
    Pick<Order, 'status' | 'adminNotes' | 'courierName' | 'trackingNumber' | 'commissionPaid'>
  >,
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

// ==================== ADMIN AUTH & TEAM USERS ====================

export interface AdminUser {
  uid: string;
  email: string;
  name: string;
  role: TeamRole;
  mode: 'firebase' | 'demo';
}

interface DemoStoredUser extends DashboardUser {
  password?: string;
}

const DEFAULT_DEMO_USERS: DemoStoredUser[] = [
  {
    uid: 'demo-owner',
    email: 'admin@zarmall.digital',
    name: 'Store Owner',
    role: 'owner',
    active: true,
    createdAt: '2026-11-01T09:00:00Z',
    updatedAt: '2026-11-01T09:00:00Z',
  },
];

function ensureDemoUsers(): DemoStoredUser[] {
  const existing = readLocal<DemoStoredUser[] | null>(STORAGE_KEYS.demoUsers, null);
  if (existing && existing.length > 0) return existing;
  localStorage.setItem(STORAGE_KEYS.demoUsers, JSON.stringify(DEFAULT_DEMO_USERS));
  return DEFAULT_DEMO_USERS;
}

function defaultNameFromEmail(email: string): string {
  const prefix = email.split('@')[0] || 'Admin';
  return prefix
    .replace(/[._-]+/g, ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

export function subscribeAdminAuth(
  onChange: (user: AdminUser | null) => void,
  onAccessDenied?: (reason: string) => void
): () => void {
  if (isFirebaseConfigured && auth) {
    const firebaseAuth = auth;
    return onAuthStateChanged(firebaseAuth, async (fbUser: User | null) => {
      if (!fbUser) {
        onChange(null);
        return;
      }

      const fallbackEmail = fbUser.email || 'admin@zarmall.digital';
      const fallbackName = fbUser.displayName || defaultNameFromEmail(fallbackEmail);

      if (!db) {
        onChange({
          uid: fbUser.uid,
          email: fallbackEmail,
          name: fallbackName,
          role: 'owner',
          mode: 'firebase',
        });
        return;
      }

      try {
        const profileRef = doc(db, 'adminUsers', fbUser.uid);
        const profileSnap = await getDoc(profileRef);

        if (profileSnap.exists()) {
          const data = profileSnap.data() as DashboardUser;
          if (!data.active) {
            onAccessDenied?.(
              'Your dashboard access has been disabled by a store owner.'
            );
            await signOut(firebaseAuth);
            onChange(null);
            return;
          }
          onChange({
            uid: fbUser.uid,
            email: data.email || fallbackEmail,
            name: data.name || fallbackName,
            role: data.role || 'owner',
            mode: 'firebase',
          });
          return;
        }

        // No profile yet: check whether strict team allowlist is already initialized
        const teamSnap = await getDoc(doc(db, 'config', 'team'));
        if (teamSnap.exists() && teamSnap.data()?.strictAccess) {
          onAccessDenied?.(
            'This account is not authorized for the ZARMALL Dashboard. Ask an Owner to add you from Team Users.'
          );
          await signOut(firebaseAuth);
          onChange(null);
          return;
        }

        // First-time bootstrap: register the existing Firebase Console admin as Owner
        const now = new Date().toISOString();
        const ownerRecord: DashboardUser = {
          uid: fbUser.uid,
          email: fallbackEmail,
          name: fallbackName,
          role: 'owner',
          active: true,
          createdAt: now,
          updatedAt: now,
        };
        const batch = writeBatch(db);
        batch.set(profileRef, ownerRecord, { merge: true });
        batch.set(
          doc(db, 'config', 'team'),
          { strictAccess: true, initializedAt: now, updatedAt: now },
          { merge: true }
        );
        await batch.commit();

        onChange({
          uid: fbUser.uid,
          email: fallbackEmail,
          name: fallbackName,
          role: 'owner',
          mode: 'firebase',
        });
      } catch {
        // Graceful fallback if updated firestore.rules haven't been published yet
        onChange({
          uid: fbUser.uid,
          email: fallbackEmail,
          name: fallbackName,
          role: 'owner',
          mode: 'firebase',
        });
      }
    });
  }

  const push = () => {
    const email = localStorage.getItem(STORAGE_KEYS.demoAdmin);
    if (!email) {
      onChange(null);
      return;
    }
    const users = ensureDemoUsers();
    const match = users.find((u) => u.email.toLowerCase() === email.toLowerCase());
    if (match && !match.active) {
      localStorage.removeItem(STORAGE_KEYS.demoAdmin);
      onAccessDenied?.('Your dashboard access has been disabled by a store owner.');
      onChange(null);
      return;
    }
    onChange({
      uid: match?.uid || 'demo-owner',
      email,
      name: match?.name || defaultNameFromEmail(email),
      role: match?.role || 'owner',
      mode: 'demo',
    });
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
  if (!email.trim() || !password.trim()) {
    throw new Error('Please enter both email and password.');
  }
  const users = ensureDemoUsers();
  const match = users.find((u) => u.email.toLowerCase() === email.trim().toLowerCase());
  if (match && !match.active) {
    throw new Error('Your dashboard access has been disabled by a store owner.');
  }
  if (match?.password && match.password !== password) {
    throw new Error('Invalid password for this demo account.');
  }
  localStorage.setItem(STORAGE_KEYS.demoAdmin, email.trim().toLowerCase());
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

export function subscribeDashboardUsers(
  onData: (users: DashboardUser[]) => void,
  onRulesError?: (needsRulesUpdate: boolean) => void
): () => void {
  if (isFirebaseConfigured && db) {
    const q = query(collection(db, 'adminUsers'), orderBy('createdAt', 'asc'));
    return onSnapshot(
      q,
      (snap) => {
        onRulesError?.(false);
        onData(snap.docs.map((d) => ({ uid: d.id, ...(d.data() as Omit<DashboardUser, 'uid'>) })));
      },
      (err) => {
        if (err?.code === 'permission-denied') {
          onRulesError?.(true);
        }
        onData([]);
      }
    );
  }

  const push = () => {
    onRulesError?.(false);
    const list = ensureDemoUsers().map(({ password: _pw, ...rest }) => rest);
    onData(list);
  };
  push();
  listeners.add(push);
  return () => listeners.delete(push);
}

export interface CreateDashboardUserInput {
  name: string;
  email: string;
  password: string;
  role: TeamRole;
  createdBy: string;
}

function mapFirebaseAuthError(err: unknown): string {
  const code = (err as { code?: string })?.code || '';
  if (code === 'auth/email-already-in-use') {
    return 'This email already exists in Firebase Auth. Use another email, or delete the old login in Firebase Console first.';
  }
  if (code === 'auth/weak-password') {
    return 'Password must be at least 6 characters long.';
  }
  if (code === 'auth/invalid-email') {
    return 'Please enter a valid email address.';
  }
  if (code === 'auth/operation-not-allowed') {
    return 'Email/Password sign-in is disabled in Firebase Console → Authentication → Sign-in method.';
  }
  if (code === 'permission-denied') {
    return 'Firestore rules need to be updated first (publish firestore.rules in Firebase Console → Firestore → Rules).';
  }
  return err instanceof Error ? err.message : 'Failed to create dashboard user.';
}

export async function createDashboardUser(
  input: CreateDashboardUserInput
): Promise<DashboardUser> {
  const cleanName = input.name.trim();
  const cleanEmail = input.email.trim().toLowerCase();
  const cleanPassword = input.password;

  if (!cleanName) throw new Error('Please enter the team member’s full name.');
  if (!cleanEmail || !cleanEmail.includes('@')) {
    throw new Error('Please enter a valid email address.');
  }
  if (cleanPassword.length < 6) {
    throw new Error('Password must be at least 6 characters.');
  }

  const now = new Date().toISOString();

  if (isFirebaseConfigured && db) {
    // Use an isolated in-memory secondary Firebase App so creating the new account
    // NEVER signs out the currently logged-in store owner.
    const secondaryAppName = `zarmall-user-creator-${Date.now()}-${Math.random()
      .toString(36)
      .slice(2, 6)}`;
    const secondaryApp = initializeApp(firebaseConfig, secondaryAppName);
    const secondaryAuth = initializeAuth(secondaryApp, {
      persistence: inMemoryPersistence,
    });

    try {
      const cred = await createUserWithEmailAndPassword(
        secondaryAuth,
        cleanEmail,
        cleanPassword
      );
      try {
        await updateProfile(cred.user, { displayName: cleanName });
      } catch {
        // Non-blocking
      }

      const newUser: DashboardUser = stripUndefined({
        uid: cred.user.uid,
        email: cleanEmail,
        name: cleanName,
        role: input.role,
        active: true,
        createdAt: now,
        updatedAt: now,
        createdBy: input.createdBy,
      });

      const batch = writeBatch(db);
      batch.set(doc(db, 'adminUsers', newUser.uid), newUser);
      batch.set(
        doc(db, 'config', 'team'),
        { strictAccess: true, updatedAt: now },
        { merge: true }
      );
      try {
        await batch.commit();
      } catch (firestoreErr) {
        // Roll back newly created Auth account so no orphan login is left behind
        try {
          await cred.user.delete();
        } catch {
          // Ignore rollback failure
        }
        throw firestoreErr;
      }

      return newUser;
    } catch (err) {
      throw new Error(mapFirebaseAuthError(err));
    } finally {
      try {
        await signOut(secondaryAuth);
      } catch {
        // Ignore
      }
      try {
        await deleteApp(secondaryApp);
      } catch {
        // Ignore
      }
    }
  }

  // Demo mode
  const users = ensureDemoUsers();
  if (users.some((u) => u.email.toLowerCase() === cleanEmail)) {
    throw new Error('A demo user with this email already exists.');
  }
  const newDemoUser: DemoStoredUser = {
    uid: `demo-${Date.now()}`,
    email: cleanEmail,
    name: cleanName,
    role: input.role,
    active: true,
    password: cleanPassword,
    createdAt: now,
    updatedAt: now,
    createdBy: input.createdBy,
  };
  users.push(newDemoUser);
  writeLocal(STORAGE_KEYS.demoUsers, users);
  const { password: _pw, ...publicUser } = newDemoUser;
  return publicUser;
}

export async function updateDashboardUser(
  uid: string,
  updates: Partial<Pick<DashboardUser, 'name' | 'role' | 'active'>>
): Promise<void> {
  const payload = stripUndefined({
    ...updates,
    ...(updates.name !== undefined ? { name: updates.name.trim() } : {}),
    updatedAt: new Date().toISOString(),
  });

  if (isFirebaseConfigured && db) {
    await updateDoc(doc(db, 'adminUsers', uid), payload);
    return;
  }

  const users = ensureDemoUsers().map((u) => (u.uid === uid ? { ...u, ...payload } : u));
  writeLocal(STORAGE_KEYS.demoUsers, users);
}

export async function sendUserPasswordReset(email: string): Promise<void> {
  if (isFirebaseConfigured && auth) {
    await sendPasswordResetEmail(auth, email.trim());
    return;
  }
  // Demo mode no-op
}

export function getStatusLabel(status: OrderStatus): string {
  return status.charAt(0).toUpperCase() + status.slice(1);
}
