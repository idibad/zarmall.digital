import { Order, OrderStatus, StoreSettings } from '../types';

export const PAKISTAN_CITIES = [
  'Karachi',
  'Lahore',
  'Islamabad',
  'Rawalpindi',
  'Faisalabad',
  'Multan',
  'Peshawar',
  'Quetta',
  'Sialkot',
  'Gujranwala',
  'Hyderabad',
  'Bahawalpur',
  'Sargodha',
  'Abbottabad',
  'Mardan',
  'Gujrat',
  'Sukkur',
  'Larkana',
  'Sheikhupura',
  'Rahim Yar Khan',
  'Sahiwal',
  'Wah Cantt',
  'Mirpur (AJK)',
  'Other City',
];

export function formatPKR(amount: number): string {
  return `Rs. ${Math.round(amount).toLocaleString('en-PK')}`;
}

export function normalizePhone(raw: string): string {
  const digits = raw.replace(/\D/g, '');
  if (digits.startsWith('92') && digits.length === 12) {
    return `0${digits.slice(2)}`;
  }
  if (digits.startsWith('0092') && digits.length === 14) {
    return `0${digits.slice(4)}`;
  }
  if (digits.length === 10 && digits.startsWith('3')) {
    return `0${digits}`;
  }
  return digits;
}

export function isValidPakistanPhone(raw: string): boolean {
  const normalized = normalizePhone(raw);
  return /^03\d{9}$/.test(normalized);
}

export function formatPhoneDisplay(raw: string): string {
  const n = normalizePhone(raw);
  if (n.length === 11) {
    return `${n.slice(0, 4)}-${n.slice(4)}`;
  }
  return raw;
}

export function toWhatsAppNumber(raw: string): string {
  const digits = raw.replace(/\D/g, '');
  if (digits.startsWith('03') && digits.length === 11) {
    return `92${digits.slice(1)}`;
  }
  if (digits.startsWith('92') && digits.length === 12) {
    return digits;
  }
  return digits;
}

export function formatDateShort(iso: string): string {
  try {
    return new Intl.DateTimeFormat('en-PK', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

export function formatDateTime(iso: string): string {
  try {
    return new Intl.DateTimeFormat('en-PK', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

export const ORDER_STATUS_META: Record<
  OrderStatus,
  { label: string; bg: string; text: string; dot: string; step: number }
> = {
  pending: {
    label: 'Pending Confirmation',
    bg: 'bg-[#f4efe4]',
    text: 'text-[#876424]',
    dot: 'bg-[#c49231]',
    step: 1,
  },
  confirmed: {
    label: 'Confirmed',
    bg: 'bg-[#e8f2ea]',
    text: 'text-[#345837]',
    dot: 'bg-[#3a8241]',
    step: 2,
  },
  packed: {
    label: 'Bubble-Packed',
    bg: 'bg-[#e6eef2]',
    text: 'text-[#285266]',
    dot: 'bg-[#3b7794]',
    step: 3,
  },
  dispatched: {
    label: 'Dispatched',
    bg: 'bg-[#ece9f5]',
    text: 'text-[#4c3b7a]',
    dot: 'bg-[#6b55a8]',
    step: 4,
  },
  delivered: {
    label: 'Delivered (COD Paid)',
    bg: 'bg-[#e2f5e6]',
    text: 'text-[#24632b]',
    dot: 'bg-[#40ad4b]',
    step: 5,
  },
  cancelled: {
    label: 'Cancelled',
    bg: 'bg-[#f5e7e6]',
    text: 'text-[#8a322d]',
    dot: 'bg-[#b8463f]',
    step: 0,
  },
  returned: {
    label: 'Returned (RTO)',
    bg: 'bg-[#eeeae4]',
    text: 'text-[#5e5a53]',
    dot: 'bg-[#8a857c]',
    step: 0,
  },
};

export const ORDER_STATUS_FLOW: OrderStatus[] = [
  'pending',
  'confirmed',
  'packed',
  'dispatched',
  'delivered',
  'cancelled',
  'returned',
];

export function buildWhatsAppOrderLink(order: Order, settings: StoreSettings): string {
  const itemsText = order.items
    .map(
      (item) =>
        `• ${item.name}${item.colorName ? ` (${item.colorName})` : ''} × ${item.quantity} — ${formatPKR(
          item.price * item.quantity
        )}`
    )
    .join('\n');

  const msg = [
    `Assalam o Alaikum ZARMALL!`,
    `I just placed a Cash on Delivery order:`,
    ``,
    `*Order ID:* ${order.orderNumber}`,
    `*Name:* ${order.customerName}`,
    `*Phone:* ${formatPhoneDisplay(order.phone)}`,
    `*City:* ${order.city}`,
    `*Address:* ${order.address}`,
    ``,
    `*Items:*`,
    itemsText,
    ``,
    ...(order.couponCode && order.discountAmount
      ? [`*Coupon (${order.couponCode}):* −${formatPKR(order.discountAmount)}`]
      : []),
    `*Total Payable (COD):* ${formatPKR(order.total)}`,
    ``,
    `Please confirm my order.`,
  ].join('\n');

  const target = toWhatsAppNumber(settings.whatsappNumber);
  return `https://wa.me/${target}?text=${encodeURIComponent(msg)}`;
}

export function buildCustomerWhatsAppLink(order: Order): string {
  const target = toWhatsAppNumber(order.phone);
  const msg = `Assalam o Alaikum ${order.customerName}, this is ZARMALL regarding your COD order ${order.orderNumber} (${formatPKR(order.total)}). Could you please confirm your delivery address in ${order.city}?`;
  return `https://wa.me/${target}?text=${encodeURIComponent(msg)}`;
}

export function downloadCSV(filename: string, headers: string[], rows: (string | number)[][]): void {
  const escape = (val: string | number) => {
    const str = String(val ?? '');
    if (str.includes(',') || str.includes('"') || str.includes('\n')) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };
  const csv = [headers.map(escape).join(','), ...rows.map((r) => r.map(escape).join(','))].join(
    '\n'
  );
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}
