export type ProductCategory = 'cups' | 'plates' | 'bowls';

export interface ColorVariant {
  id: string;
  name: string;
  hex: string;
  inStock: boolean;
  image?: string;
}

export interface Product {
  id: string;
  sku: string;
  name: string;
  subtitle: string;
  category: ProductCategory;
  price: number; // PKR
  compareAtPrice?: number; // PKR optional crossed-out price
  description: string;
  material: string;
  dimensions: string;
  care: string;
  image: string;
  images?: string[];
  badge?: string;
  featured?: boolean;
  inStock: boolean;
  colors: ColorVariant[]; // Color variants only, per brand spec
  createdAt: string;
}

export interface CartItem {
  productId: string;
  sku: string;
  name: string;
  category: ProductCategory;
  price: number;
  image: string;
  colorName?: string;
  colorHex?: string;
  quantity: number;
}

export type OrderStatus =
  | 'pending'
  | 'confirmed'
  | 'packed'
  | 'dispatched'
  | 'delivered'
  | 'cancelled'
  | 'returned';

export interface Order {
  id: string;
  orderNumber: string; // e.g., ZRM-2026-1001
  customerName: string;
  phone: string;
  normalizedPhone: string;
  city: string;
  address: string;
  deliveryNote?: string;
  items: CartItem[];
  subtotal: number;
  deliveryFee: number;
  total: number;
  paymentMethod: 'COD';
  status: OrderStatus;
  adminNotes?: string;
  courierName?: string;
  trackingNumber?: string;
  createdAt: string;
  updatedAt: string;
}

export type CustomerTag = 'New' | 'Repeat' | 'VIP' | 'Verified' | 'Caution';

export interface CustomerNoteRecord {
  normalizedPhone: string;
  tag?: CustomerTag;
  note?: string;
  updatedAt: string;
}

export interface CustomerSummary {
  normalizedPhone: string;
  phone: string;
  name: string;
  city: string;
  latestAddress: string;
  totalOrders: number;
  deliveredOrders: number;
  cancelledOrReturned: number;
  totalSpent: number;
  lastOrderDate: string;
  firstOrderDate: string;
  tag: CustomerTag;
  note: string;
  orders: Order[];
}

export interface StoreSettings {
  storeName: string;
  whatsappNumber: string; // e.g., 923001234567
  supportEmail: string;
  deliveryFee: number; // PKR
  freeDeliveryThreshold: number; // PKR
  announcementText: string;
  codNote: string;
}
