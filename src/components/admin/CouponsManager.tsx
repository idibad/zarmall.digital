import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  BadgePercent,
  Banknote,
  Check,
  CheckCircle2,
  Copy,
  Download,
  Edit3,
  MessageCircle,
  Plus,
  Save,
  Sparkles,
  Tag,
  Trash2,
  Users,
} from 'lucide-react';
import { Coupon, DiscountValueType, Order } from '../../types';
import {
  calculateCouponAmounts,
  deleteCoupon,
  markOrdersCommissionPaid,
  saveCoupon,
} from '../../lib/dataService';
import {
  downloadCSV,
  formatDateShort,
  formatPhoneDisplay,
  formatPKR,
  toWhatsAppNumber,
} from '../../lib/format';

interface CouponsManagerProps {
  coupons: Coupon[];
  orders: Order[];
}

interface CommissionRow {
  code: string;
  promoterName: string;
  promoterPhone?: string;
  totalOrders: number;
  deliveredOrders: number;
  cancelledOrders: number;
  salesDriven: number;
  customerDiscounts: number;
  payableCommission: number; // Delivered & unpaid
  pendingCommission: number; // Active (pending/confirmed/packed/dispatched) & unpaid
  paidCommission: number; // Already settled
  unpaidDeliveredOrderIds: string[];
}

function createBlankCoupon(): Coupon {
  const now = new Date().toISOString();
  return {
    id: '',
    code: '',
    promoterName: '',
    promoterPhone: '',
    discountType: 'percent',
    discountValue: 10,
    minOrderAmount: 1500,
    commissionType: 'percent',
    commissionValue: 8,
    active: true,
    expiresAt: '',
    notes: '',
    createdAt: now,
    updatedAt: now,
  };
}

export const CouponsManager: React.FC<CouponsManagerProps> = ({ coupons, orders }) => {
  const [view, setView] = useState<'codes' | 'commissions'>('codes');
  const [editing, setEditing] = useState<Coupon | null>(null);
  const [isNew, setIsNew] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [copiedCode, setCopiedCode] = useState<string | null>(null);
  const [feedback, setFeedback] = useState('');
  const [settlingCode, setSettlingCode] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setFeedback(msg);
    setTimeout(() => setFeedback(''), 2600);
  };

  // Aggregate live commissions & stats from orders + coupons
  const commissionRows = useMemo<CommissionRow[]>(() => {
    const map = new Map<string, CommissionRow>();

    // Seed with all defined coupons so even 0-order codes show cleanly
    for (const c of coupons) {
      map.set(c.code.toUpperCase(), {
        code: c.code.toUpperCase(),
        promoterName: c.promoterName || 'Store Promo',
        promoterPhone: c.promoterPhone,
        totalOrders: 0,
        deliveredOrders: 0,
        cancelledOrders: 0,
        salesDriven: 0,
        customerDiscounts: 0,
        payableCommission: 0,
        pendingCommission: 0,
        paidCommission: 0,
        unpaidDeliveredOrderIds: [],
      });
    }

    for (const ord of orders) {
      if (!ord.couponCode) continue;
      const key = ord.couponCode.toUpperCase();
      const row = map.get(key) ?? {
        code: key,
        promoterName: ord.promoterName || 'Partner',
        promoterPhone: ord.promoterPhone,
        totalOrders: 0,
        deliveredOrders: 0,
        cancelledOrders: 0,
        salesDriven: 0,
        customerDiscounts: 0,
        payableCommission: 0,
        pendingCommission: 0,
        paidCommission: 0,
        unpaidDeliveredOrderIds: [],
      };

      const isVoid = ord.status === 'cancelled' || ord.status === 'returned';
      const comm = ord.commissionAmount ?? 0;
      const disc = ord.discountAmount ?? 0;

      if (isVoid) {
        row.cancelledOrders += 1;
      } else {
        row.totalOrders += 1;
        row.salesDriven += ord.total;
        row.customerDiscounts += disc;
        if (ord.status === 'delivered') {
          row.deliveredOrders += 1;
          if (ord.commissionPaid) {
            row.paidCommission += comm;
          } else if (comm > 0) {
            row.payableCommission += comm;
            row.unpaidDeliveredOrderIds.push(ord.id);
          }
        } else {
          if (ord.commissionPaid) {
            row.paidCommission += comm;
          } else {
            row.pendingCommission += comm;
          }
        }
      }

      map.set(key, row);
    }

    return Array.from(map.values()).sort(
      (a, b) =>
        b.payableCommission - a.payableCommission ||
        b.salesDriven - a.salesDriven ||
        b.totalOrders - a.totalOrders
    );
  }, [coupons, orders]);

  const totals = useMemo(() => {
    return commissionRows.reduce(
      (acc, r) => ({
        orders: acc.orders + r.totalOrders,
        discounts: acc.discounts + r.customerDiscounts,
        payable: acc.payable + r.payableCommission,
        pending: acc.pending + r.pendingCommission,
        paid: acc.paid + r.paidCommission,
      }),
      { orders: 0, discounts: 0, payable: 0, pending: 0, paid: 0 }
    );
  }, [commissionRows]);

  const openCreate = () => {
    setIsNew(true);
    setError('');
    setEditing(createBlankCoupon());
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const openEdit = (coupon: Coupon) => {
    setIsNew(false);
    setError('');
    setEditing(JSON.parse(JSON.stringify(coupon)));
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const generateCode = () => {
    if (!editing) return;
    const prefix =
      editing.promoterName
        .trim()
        .toUpperCase()
        .replace(/[^A-Z]/g, '')
        .slice(0, 6) || 'ZARMALL';
    const num = editing.discountValue > 0 ? Math.round(editing.discountValue) : 10;
    setEditing({ ...editing, code: `${prefix}${num}` });
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    setError('');
    const cleanCode = editing.code.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '');
    if (cleanCode.length < 3) {
      setError('Coupon code must be at least 3 letters/numbers (e.g., AYESHA10).');
      return;
    }
    if (editing.discountValue <= 0) {
      setError('Customer discount must be greater than 0.');
      return;
    }
    if (editing.discountType === 'percent' && editing.discountValue > 90) {
      setError('Percentage discount cannot exceed 90%.');
      return;
    }
    if (editing.commissionType === 'percent' && editing.commissionValue > 80) {
      setError('Percentage commission cannot exceed 80%.');
      return;
    }

    setSaving(true);
    try {
      await saveCoupon({ ...editing, code: cleanCode, id: cleanCode });
      setEditing(null);
      showToast(`Coupon ${cleanCode} saved.`);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save coupon.');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleActive = async (coupon: Coupon) => {
    await saveCoupon({ ...coupon, active: !coupon.active });
  };

  const handleDelete = async (coupon: Coupon) => {
    if (!window.confirm(`Delete coupon "${coupon.code}"? Past order history stays intact.`)) return;
    await deleteCoupon(coupon.id);
    if (editing?.id === coupon.id) setEditing(null);
  };

  const handleCopy = (code: string) => {
    navigator.clipboard?.writeText(code);
    setCopiedCode(code);
    setTimeout(() => setCopiedCode(null), 1500);
  };

  const handleMarkPaid = async (row: CommissionRow) => {
    if (row.unpaidDeliveredOrderIds.length === 0) return;
    if (
      !window.confirm(
        `Mark ${formatPKR(row.payableCommission)} commission as PAID to ${row.promoterName} (${
          row.unpaidDeliveredOrderIds.length
        } delivered orders)?`
      )
    ) {
      return;
    }
    setSettlingCode(row.code);
    try {
      await markOrdersCommissionPaid(row.unpaidDeliveredOrderIds, true);
      showToast(`Marked ${formatPKR(row.payableCommission)} paid for ${row.code}.`);
    } finally {
      setSettlingCode(null);
    }
  };

  const handleExportCommissions = () => {
    const headers = [
      'Coupon Code',
      'Promoter / User',
      'Promoter Phone',
      'Active Orders',
      'Delivered Orders',
      'Cancelled/RTO',
      'Sales Driven (PKR)',
      'Customer Discounts (PKR)',
      'Payable Commission (PKR)',
      'Pending In-Transit (PKR)',
      'Paid Commission (PKR)',
    ];
    const rows = commissionRows.map((r) => [
      r.code,
      r.promoterName,
      r.promoterPhone ? formatPhoneDisplay(r.promoterPhone) : '',
      r.totalOrders,
      r.deliveredOrders,
      r.cancelledOrders,
      r.salesDriven,
      r.customerDiscounts,
      r.payableCommission,
      r.pendingCommission,
      r.paidCommission,
    ]);
    downloadCSV(`zarmall-commissions-${new Date().toISOString().slice(0, 10)}.csv`, headers, rows);
  };

  const buildPromoterWhatsAppLink = (row: CommissionRow) => {
    const target = row.promoterPhone ? toWhatsAppNumber(row.promoterPhone) : '';
    const msg = [
      `Assalam o Alaikum ${row.promoterName}!`,
      `Here is your ZARMALL Partner Report for code *${row.code}*:`,
      ``,
      `• Total Active Orders: ${row.totalOrders}`,
      `• Delivered Orders: ${row.deliveredOrders}`,
      `• Total Sales Driven: ${formatPKR(row.salesDriven)}`,
      `• Payable Commission Now: *${formatPKR(row.payableCommission)}*`,
      ...(row.pendingCommission > 0
        ? [`• Pending (In-Transit): ${formatPKR(row.pendingCommission)}`]
        : []),
      `• Total Paid So Far: ${formatPKR(row.paidCommission)}`,
      ``,
      `Thank you for partnering with ZARMALL (zarmall.digital)!`,
    ].join('\n');
    return target
      ? `https://wa.me/${target}?text=${encodeURIComponent(msg)}`
      : `https://wa.me/?text=${encodeURIComponent(msg)}`;
  };

  // ==================== FULL-PAGE COUPON CREATOR / EDITOR ====================
  if (editing) {
    const sampleSubtotal = 3000;
    const sampleCalc = calculateCouponAmounts(editing, sampleSubtotal);
    const sampleCustomerPays = Math.max(0, sampleSubtotal - sampleCalc.discountAmount);

    return (
      <form onSubmit={handleSave} className="animate-fade-up space-y-6 pb-10">
        <div className="flex flex-col gap-4 border-b border-[#dedcd6] pb-5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <button
              type="button"
              onClick={() => setEditing(null)}
              className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-medium text-[#62605b] hover:text-[#2e2e2e]"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Back to Coupons &amp; Commissions
            </button>
            <h1 className="mt-2 font-editorial text-3xl font-medium text-[#2e2e2e] sm:text-4xl">
              {isNew ? 'Create Coupon & Partner Code' : `Edit Code: ${editing.code}`}
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setEditing(null)}
              className="cursor-pointer rounded-full border border-[#dedcd6] bg-white px-5 py-2.5 text-xs font-medium text-[#2e2e2e]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex cursor-pointer items-center gap-2 rounded-full bg-[#345837] px-6 py-2.5 text-xs font-semibold text-[#f6f4f0] hover:bg-[#2a472c] disabled:opacity-50"
            >
              <Save className="h-3.5 w-3.5" />
              {saving ? 'Saving...' : isNew ? 'Create Coupon Code' : 'Save Changes'}
            </button>
          </div>
        </div>

        {error && (
          <div className="rounded-2xl border border-[#b8463f]/30 bg-[#f5e7e6] px-4 py-3 text-xs font-medium text-[#8a322d]">
            {error}
          </div>
        )}

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Left Form Sections */}
          <div className="space-y-5 lg:col-span-8">
            {/* Code & Partner Info */}
            <section className="rounded-[22px] border border-[#dedcd6] bg-white p-5 sm:rounded-[24px] sm:p-6">
              <h2 className="font-editorial text-2xl font-medium text-[#2e2e2e]">
                Code &amp; Partner User
              </h2>
              <p className="mt-0.5 text-xs text-[#62605b]">
                Assign this code to an influencer, affiliate, or sales rep who earns commission on every order.
              </p>

              <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-xs font-semibold uppercase">
                    Partner / User Name *
                  </label>
                  <input
                    required
                    value={editing.promoterName}
                    onChange={(e) => setEditing({ ...editing, promoterName: e.target.value })}
                    placeholder="e.g., Ayesha Reviews or Store Promo"
                    className="w-full rounded-xl border border-[#dedcd6] bg-[#f6f4f0]/70 px-4 py-3 text-base outline-none focus:border-[#345837] focus:bg-white sm:text-sm"
                  />
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-semibold uppercase">
                    Partner Phone / EasyPaisa (Optional)
                  </label>
                  <input
                    type="tel"
                    value={editing.promoterPhone ?? ''}
                    onChange={(e) => setEditing({ ...editing, promoterPhone: e.target.value })}
                    placeholder="03XX-XXXXXXX"
                    className="w-full rounded-xl border border-[#dedcd6] bg-[#f6f4f0]/70 px-4 py-3 text-base outline-none focus:border-[#345837] focus:bg-white sm:text-sm"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="mb-1.5 block text-xs font-semibold uppercase">
                    Coupon Code *
                  </label>
                  <div className="flex gap-2">
                    <input
                      required
                      disabled={!isNew}
                      value={editing.code}
                      onChange={(e) =>
                        setEditing({
                          ...editing,
                          code: e.target.value.toUpperCase().replace(/[^A-Z0-9_-]/g, ''),
                        })
                      }
                      placeholder="AYESHA10"
                      className="flex-1 rounded-xl border border-[#dedcd6] bg-[#f6f4f0]/70 px-4 py-3 font-mono text-base font-bold uppercase outline-none focus:border-[#345837] focus:bg-white disabled:opacity-60 sm:text-sm"
                    />
                    {isNew && (
                      <button
                        type="button"
                        onClick={generateCode}
                        className="inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-xl border border-[#dedcd6] bg-[#efede7] px-4 py-2 text-xs font-medium text-[#2e2e2e] hover:border-[#345837]"
                      >
                        <Sparkles className="h-3.5 w-3.5 text-[#345837]" />
                        Auto-Fill
                      </button>
                    )}
                  </div>
                </div>
              </div>
            </section>

            {/* Customer Discount */}
            <section className="rounded-[22px] border border-[#dedcd6] bg-white p-5 sm:rounded-[24px] sm:p-6">
              <h2 className="font-editorial text-2xl font-medium text-[#2e2e2e]">
                Customer Discount
              </h2>
              <p className="mt-0.5 text-xs text-[#62605b]">
                Instant savings deducted from the customer’s COD order when they apply this code.
              </p>

              <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div>
                  <label className="mb-1.5 block text-xs font-semibold uppercase">
                    Discount Type
                  </label>
                  <select
                    value={editing.discountType}
                    onChange={(e) =>
                      setEditing({
                        ...editing,
                        discountType: e.target.value as DiscountValueType,
                      })
                    }
                    className="w-full rounded-xl border border-[#dedcd6] bg-[#f6f4f0]/70 px-4 py-3 text-base outline-none focus:border-[#345837] focus:bg-white sm:text-sm"
                  >
                    <option value="percent">Percentage (% Off)</option>
                    <option value="fixed">Fixed Amount (PKR Off)</option>
                  </select>
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-semibold uppercase">
                    {editing.discountType === 'percent' ? 'Discount % *' : 'Discount PKR *'}
                  </label>
                  <input
                    type="number"
                    required
                    min={1}
                    max={editing.discountType === 'percent' ? 90 : 50000}
                    value={editing.discountValue}
                    onChange={(e) =>
                      setEditing({ ...editing, discountValue: Number(e.target.value) })
                    }
                    className="w-full rounded-xl border border-[#dedcd6] bg-[#f6f4f0]/70 px-4 py-3 text-base outline-none focus:border-[#345837] focus:bg-white sm:text-sm"
                  />
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-semibold uppercase">
                    Min Order (PKR)
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={editing.minOrderAmount ?? 0}
                    onChange={(e) =>
                      setEditing({
                        ...editing,
                        minOrderAmount: e.target.value ? Number(e.target.value) : 0,
                      })
                    }
                    placeholder="0 for no minimum"
                    className="w-full rounded-xl border border-[#dedcd6] bg-[#f6f4f0]/70 px-4 py-3 text-base outline-none focus:border-[#345837] focus:bg-white sm:text-sm"
                  />
                </div>
              </div>
            </section>

            {/* Promoter Commission */}
            <section className="rounded-[22px] border border-[#dedcd6] bg-white p-5 sm:rounded-[24px] sm:p-6">
              <h2 className="font-editorial text-2xl font-medium text-[#2e2e2e]">
                Partner User Commission
              </h2>
              <p className="mt-0.5 text-xs text-[#62605b]">
                Commission automatically credited to {editing.promoterName || 'this partner'} on every order using this code. Set to 0 for store-only promos.
              </p>

              <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-xs font-semibold uppercase">
                    Commission Type
                  </label>
                  <select
                    value={editing.commissionType}
                    onChange={(e) =>
                      setEditing({
                        ...editing,
                        commissionType: e.target.value as DiscountValueType,
                      })
                    }
                    className="w-full rounded-xl border border-[#dedcd6] bg-[#f6f4f0]/70 px-4 py-3 text-base outline-none focus:border-[#345837] focus:bg-white sm:text-sm"
                  >
                    <option value="percent">% of Net Order Value</option>
                    <option value="fixed">Flat PKR per Order</option>
                  </select>
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-semibold uppercase">
                    {editing.commissionType === 'percent'
                      ? 'Commission %'
                      : 'Commission per Order (PKR)'}
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={editing.commissionType === 'percent' ? 80 : 50000}
                    value={editing.commissionValue}
                    onChange={(e) =>
                      setEditing({ ...editing, commissionValue: Number(e.target.value) })
                    }
                    className="w-full rounded-xl border border-[#dedcd6] bg-[#f6f4f0]/70 px-4 py-3 text-base outline-none focus:border-[#345837] focus:bg-white sm:text-sm"
                  />
                </div>
              </div>
            </section>

            {/* Expiry & Notes */}
            <section className="rounded-[22px] border border-[#dedcd6] bg-white p-5 sm:rounded-[24px] sm:p-6">
              <h2 className="font-editorial text-2xl font-medium text-[#2e2e2e]">
                Schedule &amp; Notes
              </h2>
              <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-xs font-semibold uppercase">
                    Expiry Date (Optional)
                  </label>
                  <input
                    type="date"
                    value={editing.expiresAt ?? ''}
                    onChange={(e) => setEditing({ ...editing, expiresAt: e.target.value })}
                    className="w-full rounded-xl border border-[#dedcd6] bg-[#f6f4f0]/70 px-4 py-3 text-base outline-none focus:border-[#345837] focus:bg-white sm:text-sm"
                  />
                </div>
                <div className="flex items-end">
                  <label className="flex w-full cursor-pointer items-center justify-between rounded-xl border border-[#dedcd6] bg-[#f6f4f0]/70 px-4 py-3 text-xs font-semibold">
                    <span>Coupon Active</span>
                    <input
                      type="checkbox"
                      checked={editing.active}
                      onChange={(e) => setEditing({ ...editing, active: e.target.checked })}
                      className="h-4 w-4 accent-[#345837]"
                    />
                  </label>
                </div>
                <div className="sm:col-span-2">
                  <label className="mb-1.5 block text-xs font-semibold uppercase">
                    Internal Notes
                  </label>
                  <input
                    value={editing.notes ?? ''}
                    onChange={(e) => setEditing({ ...editing, notes: e.target.value })}
                    placeholder="e.g., Instagram reel campaign, payout via EasyPaisa"
                    className="w-full rounded-xl border border-[#dedcd6] bg-[#f6f4f0]/70 px-4 py-3 text-base outline-none focus:border-[#345837] focus:bg-white sm:text-sm"
                  />
                </div>
              </div>
            </section>
          </div>

          {/* Right Column: Live Margin & Payout Preview */}
          <div className="lg:col-span-4">
            <section className="rounded-[24px] border border-[#dedcd6] bg-white p-5 lg:sticky lg:top-8">
              <span className="text-[10px] font-semibold tracking-[0.14em] text-[#345837] uppercase">
                Live Example Preview
              </span>
              <h3 className="mt-1 font-editorial text-2xl font-medium text-[#2e2e2e]">
                On a {formatPKR(sampleSubtotal)} Order
              </h3>

              <div className="mt-4 space-y-2.5 rounded-2xl bg-[#f6f4f0] p-4 text-xs">
                <div className="flex justify-between text-[#62605b]">
                  <span>Order Subtotal</span>
                  <span>{formatPKR(sampleSubtotal)}</span>
                </div>
                <div className="flex justify-between font-medium text-[#3a8241]">
                  <span>
                    Customer Discount ({editing.code || 'CODE'})
                  </span>
                  <span>−{formatPKR(sampleCalc.discountAmount)}</span>
                </div>
                <div className="flex justify-between border-t border-[#dedcd6] pt-2.5 text-sm font-bold text-[#2e2e2e]">
                  <span>Customer Pays (excl. ship)</span>
                  <span>{formatPKR(sampleCustomerPays)}</span>
                </div>
              </div>

              <div className="mt-3 rounded-2xl border border-[#345837]/25 bg-[#e8f2ea]/75 p-4 text-xs">
                <div className="font-semibold text-[#345837]">
                  Partner Commission ({editing.promoterName || 'Partner'})
                </div>
                <div className="mt-1 text-2xl font-bold text-[#2e2e2e]">
                  {formatPKR(sampleCalc.commissionAmount)}
                </div>
                <p className="mt-1 text-[11px] text-[#49574b]">
                  Net left for ZARMALL before delivery:{' '}
                  <strong>{formatPKR(Math.max(0, sampleCustomerPays - sampleCalc.commissionAmount))}</strong>
                </p>
              </div>
            </section>
          </div>
        </div>
      </form>
    );
  }

  // ==================== MAIN COUPONS & COMMISSIONS HUB ====================
  return (
    <div className="space-y-5 sm:space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-editorial text-3xl font-medium text-[#2e2e2e] sm:text-4xl">
            Coupons &amp; Commissions
          </h1>
          <p className="text-xs text-[#62605b]">
            Create customer discount codes, assign partner users, and settle delivered commissions.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleExportCommissions}
            className="inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 rounded-full border border-[#dedcd6] bg-white px-4 py-2 text-xs font-medium text-[#2e2e2e] hover:border-[#345837]"
          >
            <Download className="h-3.5 w-3.5 text-[#345837]" />
            Export CSV
          </button>
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 rounded-full bg-[#345837] px-5 py-2 text-xs font-semibold text-[#f6f4f0] hover:bg-[#2a472c]"
          >
            <Plus className="h-4 w-4" />
            Create Coupon Code
          </button>
        </div>
      </div>

      {feedback && (
        <div className="inline-flex items-center gap-2 rounded-full bg-[#e2f5e6] px-4 py-2 text-xs font-semibold text-[#24632b]">
          <CheckCircle2 className="h-4 w-4" />
          {feedback}
        </div>
      )}

      {/* 2x2 Mobile / 4-Column Desktop KPI Grid */}
      <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <div className="rounded-[20px] border border-[#dedcd6] bg-white p-4 sm:rounded-[24px] sm:p-5">
          <div className="flex items-center justify-between text-[11px] text-[#62605b] sm:text-xs">
            <span>Active Codes</span>
            <Tag className="h-4 w-4 text-[#345837]" />
          </div>
          <div className="mt-2 text-lg font-bold text-[#2e2e2e] sm:mt-3 sm:text-2xl">
            {coupons.filter((c) => c.active).length} / {coupons.length}
          </div>
          <div className="mt-1 text-[10px] text-[#62605b] sm:text-[11px]">
            {totals.orders} coupon order(s)
          </div>
        </div>

        <div className="rounded-[20px] border border-[#dedcd6] bg-white p-4 sm:rounded-[24px] sm:p-5">
          <div className="flex items-center justify-between text-[11px] text-[#62605b] sm:text-xs">
            <span>Payable Now</span>
            <Banknote className="h-4 w-4 text-[#3a8241]" />
          </div>
          <div className="mt-2 text-lg font-bold text-[#345837] sm:mt-3 sm:text-2xl">
            {formatPKR(totals.payable)}
          </div>
          <div className="mt-1 text-[10px] text-[#62605b] sm:text-[11px]">
            Delivered &amp; unpaid
          </div>
        </div>

        <div className="rounded-[20px] border border-[#dedcd6] bg-white p-4 sm:rounded-[24px] sm:p-5">
          <div className="flex items-center justify-between text-[11px] text-[#62605b] sm:text-xs">
            <span>Paid Out</span>
            <Users className="h-4 w-4 text-[#345837]" />
          </div>
          <div className="mt-2 text-lg font-bold text-[#2e2e2e] sm:mt-3 sm:text-2xl">
            {formatPKR(totals.paid)}
          </div>
          <div className="mt-1 text-[10px] text-[#62605b] sm:text-[11px]">
            {formatPKR(totals.pending)} in-transit
          </div>
        </div>

        <div className="rounded-[20px] border border-[#dedcd6] bg-white p-4 sm:rounded-[24px] sm:p-5">
          <div className="flex items-center justify-between text-[11px] text-[#62605b] sm:text-xs">
            <span>Discounts Given</span>
            <BadgePercent className="h-4 w-4 text-[#c49231]" />
          </div>
          <div className="mt-2 text-lg font-bold text-[#2e2e2e] sm:mt-3 sm:text-2xl">
            {formatPKR(totals.discounts)}
          </div>
          <div className="mt-1 text-[10px] text-[#62605b] sm:text-[11px]">
            Customer savings
          </div>
        </div>
      </div>

      {/* Sub-view Switcher */}
      <div className="flex gap-2">
        <button
          type="button"
          onClick={() => setView('codes')}
          className={`cursor-pointer rounded-full px-4 py-2 text-xs font-semibold transition ${
            view === 'codes'
              ? 'bg-[#2e2e2e] text-[#f6f4f0]'
              : 'border border-[#dedcd6] bg-white text-[#62605b]'
          }`}
        >
          Coupon Codes ({coupons.length})
        </button>
        <button
          type="button"
          onClick={() => setView('commissions')}
          className={`cursor-pointer rounded-full px-4 py-2 text-xs font-semibold transition ${
            view === 'commissions'
              ? 'bg-[#345837] text-[#f6f4f0]'
              : 'border border-[#dedcd6] bg-white text-[#62605b]'
          }`}
        >
          Partner Commissions ({commissionRows.length})
        </button>
      </div>

      {/* VIEW 1: COUPON CODES GRID */}
      {view === 'codes' && (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {coupons.length === 0 ? (
            <div className="rounded-[24px] border border-[#dedcd6] bg-white p-10 text-center md:col-span-2">
              <h3 className="font-editorial text-2xl text-[#2e2e2e]">No coupon codes yet</h3>
              <p className="mt-1 text-xs text-[#62605b]">
                Create your first discount code for customers or assign one to a partner to track commissions.
              </p>
              <button
                type="button"
                onClick={openCreate}
                className="mt-4 cursor-pointer rounded-full bg-[#345837] px-5 py-2.5 text-xs font-semibold text-white"
              >
                Create First Coupon
              </button>
            </div>
          ) : (
            coupons.map((coupon) => {
              const stats = commissionRows.find((r) => r.code === coupon.code.toUpperCase());
              return (
                <div
                  key={coupon.id}
                  className="flex flex-col justify-between rounded-[22px] border border-[#dedcd6] bg-white p-5"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="rounded-lg bg-[#efede7] px-2.5 py-1 font-mono text-sm font-bold text-[#2e2e2e]">
                            {coupon.code}
                          </span>
                          <button
                            type="button"
                            onClick={() => handleCopy(coupon.code)}
                            title="Copy code"
                            className="cursor-pointer rounded-full p-1.5 text-[#62605b] hover:bg-[#f6f4f0] hover:text-[#2e2e2e]"
                          >
                            {copiedCode === coupon.code ? (
                              <Check className="h-3.5 w-3.5 text-[#3a8241]" />
                            ) : (
                              <Copy className="h-3.5 w-3.5" />
                            )}
                          </button>
                        </div>
                        <div className="mt-2 text-sm font-semibold text-[#2e2e2e]">
                          {coupon.promoterName}
                        </div>
                        {coupon.promoterPhone && (
                          <div className="text-xs text-[#62605b]">
                            {formatPhoneDisplay(coupon.promoterPhone)}
                          </div>
                        )}
                      </div>

                      <button
                        type="button"
                        onClick={() => handleToggleActive(coupon)}
                        className={`cursor-pointer rounded-full px-3 py-1 text-[11px] font-semibold ${
                          coupon.active
                            ? 'bg-[#e2f5e6] text-[#24632b]'
                            : 'bg-[#f5e7e6] text-[#8a322d]'
                        }`}
                      >
                        {coupon.active ? 'Active' : 'Paused'}
                      </button>
                    </div>

                    <div className="mt-4 grid grid-cols-2 gap-2.5 text-xs">
                      <div className="rounded-xl bg-[#f6f4f0] p-3">
                        <div className="text-[10px] font-semibold text-[#62605b] uppercase">
                          Customer Gets
                        </div>
                        <div className="mt-1 font-bold text-[#345837]">
                          {coupon.discountType === 'percent'
                            ? `${coupon.discountValue}% OFF`
                            : `${formatPKR(coupon.discountValue)} OFF`}
                        </div>
                        {coupon.minOrderAmount ? (
                          <div className="text-[10px] text-[#62605b]">
                            Min {formatPKR(coupon.minOrderAmount)}
                          </div>
                        ) : null}
                      </div>

                      <div className="rounded-xl bg-[#f6f4f0] p-3">
                        <div className="text-[10px] font-semibold text-[#62605b] uppercase">
                          Partner Earns
                        </div>
                        <div className="mt-1 font-bold text-[#2e2e2e]">
                          {coupon.commissionValue > 0
                            ? coupon.commissionType === 'percent'
                              ? `${coupon.commissionValue}% Commission`
                              : `${formatPKR(coupon.commissionValue)} / order`
                            : 'No Commission'}
                        </div>
                        <div className="text-[10px] text-[#62605b]">
                          {stats?.totalOrders ?? 0} orders · {formatPKR(stats?.salesDriven ?? 0)}
                        </div>
                      </div>
                    </div>

                    {coupon.expiresAt && (
                      <p className="mt-3 text-[11px] text-[#62605b]">
                        Expires: <strong>{formatDateShort(coupon.expiresAt)}</strong>
                      </p>
                    )}
                  </div>

                  <div className="mt-4 flex items-center justify-between border-t border-[#dedcd6]/70 pt-3">
                    <span className="text-[11px] text-[#62605b]">
                      Payable:{' '}
                      <strong className="text-[#345837]">
                        {formatPKR(stats?.payableCommission ?? 0)}
                      </strong>
                    </span>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => openEdit(coupon)}
                        className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-[#dedcd6] bg-[#f6f4f0] px-3.5 py-1.5 text-xs font-medium text-[#2e2e2e] hover:border-[#2e2e2e]"
                      >
                        <Edit3 className="h-3 w-3" />
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(coupon)}
                        aria-label="Delete coupon"
                        className="cursor-pointer rounded-full p-1.5 text-[#62605b] hover:bg-[#f5e7e6] hover:text-[#8a322d]"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}

      {/* VIEW 2: PARTNER COMMISSIONS & PAYOUTS LEDGER */}
      {view === 'commissions' && (
        <div className="space-y-3">
          {commissionRows.length === 0 ? (
            <div className="rounded-[24px] border border-[#dedcd6] bg-white p-10 text-center text-sm text-[#62605b]">
              No commission activity recorded yet.
            </div>
          ) : (
            commissionRows.map((row) => (
              <div
                key={row.code}
                className="rounded-[22px] border border-[#dedcd6] bg-white p-4 sm:p-5"
              >
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-lg bg-[#efede7] px-2.5 py-0.5 font-mono text-xs font-bold text-[#2e2e2e]">
                        {row.code}
                      </span>
                      <span className="text-sm font-semibold text-[#2e2e2e]">
                        {row.promoterName}
                      </span>
                      {row.promoterPhone && (
                        <span className="text-xs text-[#62605b]">
                          · {formatPhoneDisplay(row.promoterPhone)}
                        </span>
                      )}
                    </div>
                    <div className="mt-1 text-xs text-[#62605b]">
                      {row.totalOrders} active order(s) ·{' '}
                      <span className="text-[#3a8241]">{row.deliveredOrders} delivered</span>
                      {row.cancelledOrders > 0 && (
                        <span className="text-[#8a322d]"> · {row.cancelledOrders} void</span>
                      )}{' '}
                      · Sales: <strong className="text-[#2e2e2e]">{formatPKR(row.salesDriven)}</strong>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <a
                      href={buildPromoterWhatsAppLink(row)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex min-h-[36px] items-center gap-1.5 rounded-full border border-[#dedcd6] bg-[#f6f4f0] px-3.5 py-1.5 text-xs font-medium text-[#345837] hover:border-[#345837]"
                    >
                      <MessageCircle className="h-3.5 w-3.5" />
                      WhatsApp Report
                    </a>
                    <button
                      type="button"
                      disabled={
                        row.payableCommission <= 0 || settlingCode === row.code
                      }
                      onClick={() => handleMarkPaid(row)}
                      className="inline-flex min-h-[36px] cursor-pointer items-center gap-1.5 rounded-full bg-[#345837] px-4 py-1.5 text-xs font-semibold text-white hover:bg-[#2a472c] disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      {settlingCode === row.code
                        ? 'Settling...'
                        : `Mark Paid (${formatPKR(row.payableCommission)})`}
                    </button>
                  </div>
                </div>

                <div className="mt-3.5 grid grid-cols-3 gap-2 border-t border-[#dedcd6]/70 pt-3 text-center text-xs">
                  <div className="rounded-xl bg-[#e8f2ea]/75 p-2.5">
                    <div className="text-[10px] font-medium text-[#345837] uppercase">
                      Payable Now
                    </div>
                    <div className="mt-0.5 font-bold text-[#345837]">
                      {formatPKR(row.payableCommission)}
                    </div>
                  </div>
                  <div className="rounded-xl bg-[#f4efe4]/80 p-2.5">
                    <div className="text-[10px] font-medium text-[#876424] uppercase">
                      In-Transit
                    </div>
                    <div className="mt-0.5 font-bold text-[#876424]">
                      {formatPKR(row.pendingCommission)}
                    </div>
                  </div>
                  <div className="rounded-xl bg-[#f6f4f0] p-2.5">
                    <div className="text-[10px] font-medium text-[#62605b] uppercase">
                      Settled Paid
                    </div>
                    <div className="mt-0.5 font-bold text-[#2e2e2e]">
                      {formatPKR(row.paidCommission)}
                    </div>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
};
