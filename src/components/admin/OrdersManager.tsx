import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  ClipboardList,
  Download,
  FileText,
  Layers,
  MessageCircle,
  Printer,
  Save,
  Search,
  Truck,
  X,
} from 'lucide-react';
import { Order, OrderStatus } from '../../types';
import {
  buildCustomerWhatsAppLink,
  downloadCSV,
  formatDateShort,
  formatDateTime,
  formatPhoneDisplay,
  formatPKR,
  ORDER_STATUS_FLOW,
  ORDER_STATUS_META,
} from '../../lib/format';
import { bulkUpdateOrders, updateOrder } from '../../lib/dataService';
import {
  openBatchCodSlipsPdf,
  openBatchPickListPdf,
  SlipLayout,
} from '../../lib/slipPrinter';

interface OrdersManagerProps {
  orders: Order[];
}

const COURIER_PRESETS = ['PostEx', 'TCS', 'Leopards', 'Trax', 'CallCourier', 'BlueEx', 'Local Rider'];

export const OrdersManager: React.FC<OrdersManagerProps> = ({ orders }) => {
  const [statusFilter, setStatusFilter] = useState<'all' | OrderStatus>('all');
  const [search, setSearch] = useState('');
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);

  // Bulk processing state
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [bulkStatus, setBulkStatus] = useState<OrderStatus>('confirmed');
  const [bulkCourier, setBulkCourier] = useState('');
  const [slipLayout, setSlipLayout] = useState<SlipLayout>('two-per-a4');
  const [bulkBusy, setBulkBusy] = useState(false);
  const [bulkFeedback, setBulkFeedback] = useState('');

  // Full-page detail editor state
  const [editStatus, setEditStatus] = useState<OrderStatus>('pending');
  const [editCourier, setEditCourier] = useState('');
  const [editTracking, setEditTracking] = useState('');
  const [editNotes, setEditNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);

  const openOrderPage = (order: Order) => {
    setSelectedOrder(order);
    setEditStatus(order.status);
    setEditCourier(order.courierName ?? '');
    setEditTracking(order.trackingNumber ?? '');
    setEditNotes(order.adminNotes ?? '');
    setSavedNotice(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const counts = useMemo(() => {
    const map: Record<string, number> = { all: orders.length };
    for (const s of ORDER_STATUS_FLOW) {
      map[s] = orders.filter((o) => o.status === s).length;
    }
    return map;
  }, [orders]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return orders.filter((o) => {
      if (statusFilter !== 'all' && o.status !== statusFilter) return false;
      if (!q) return true;
      return (
        o.orderNumber.toLowerCase().includes(q) ||
        o.customerName.toLowerCase().includes(q) ||
        o.phone.toLowerCase().includes(q) ||
        o.normalizedPhone.includes(q) ||
        o.city.toLowerCase().includes(q)
      );
    });
  }, [orders, statusFilter, search]);

  const selectedOrders = useMemo(
    () => orders.filter((o) => selectedIds.has(o.id)),
    [orders, selectedIds]
  );

  const allFilteredSelected =
    filtered.length > 0 && filtered.every((o) => selectedIds.has(o.id));

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleSelectAllFiltered = () => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (allFilteredSelected) {
        filtered.forEach((o) => next.delete(o.id));
      } else {
        filtered.forEach((o) => next.add(o.id));
      }
      return next;
    });
  };

  const clearSelection = () => setSelectedIds(new Set());

  const showBulkMessage = (msg: string) => {
    setBulkFeedback(msg);
    setTimeout(() => setBulkFeedback(''), 2600);
  };

  const handleBulkApplyStatus = async () => {
    if (selectedOrders.length === 0) return;
    setBulkBusy(true);
    try {
      await bulkUpdateOrders(selectedOrders, { status: bulkStatus });
      showBulkMessage(
        `Updated ${selectedOrders.length} order(s) to ${ORDER_STATUS_META[bulkStatus].label}.`
      );
      clearSelection();
    } finally {
      setBulkBusy(false);
    }
  };

  const handleBulkApplyCourier = async () => {
    if (selectedOrders.length === 0 || !bulkCourier.trim()) return;
    setBulkBusy(true);
    try {
      await bulkUpdateOrders(selectedOrders, { courierName: bulkCourier.trim() });
      showBulkMessage(
        `Assigned ${bulkCourier.trim()} to ${selectedOrders.length} order(s).`
      );
      setBulkCourier('');
    } finally {
      setBulkBusy(false);
    }
  };

  const handleQuickStatusChange = async (order: Order, status: OrderStatus) => {
    await updateOrder(order.id, { status }, order.orderNumber);
  };

  const handleSaveDetails = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedOrder) return;
    setSaving(true);
    try {
      await updateOrder(
        selectedOrder.id,
        {
          status: editStatus,
          courierName: editCourier.trim(),
          trackingNumber: editTracking.trim(),
          adminNotes: editNotes.trim(),
        },
        selectedOrder.orderNumber
      );
      setSelectedOrder({
        ...selectedOrder,
        status: editStatus,
        courierName: editCourier.trim(),
        trackingNumber: editTracking.trim(),
        adminNotes: editNotes.trim(),
      });
      setSavedNotice(true);
      setTimeout(() => setSavedNotice(false), 2000);
    } finally {
      setSaving(false);
    }
  };

  const handleExportCSV = (targetList: Order[]) => {
    const headers = [
      'Order Number',
      'Date',
      'Status',
      'Customer Name',
      'Phone',
      'City',
      'Address',
      'Items',
      'Coupon Code',
      'Discount (PKR)',
      'Promoter',
      'Commission (PKR)',
      'Subtotal (PKR)',
      'Delivery (PKR)',
      'COD Total (PKR)',
      'Courier',
      'Tracking',
      'Notes',
    ];
    const rows = targetList.map((o) => [
      o.orderNumber,
      formatDateShort(o.createdAt),
      o.status.toUpperCase(),
      o.customerName,
      formatPhoneDisplay(o.phone),
      o.city,
      o.address,
      o.items
        .map((i) => `${i.name}${i.colorName ? ` (${i.colorName})` : ''} x${i.quantity}`)
        .join(' | '),
      o.couponCode ?? '',
      o.discountAmount ?? 0,
      o.promoterName ?? '',
      o.commissionAmount ?? 0,
      o.subtotal,
      o.deliveryFee,
      o.total,
      o.courierName ?? '',
      o.trackingNumber ?? '',
      o.adminNotes ?? '',
    ]);
    downloadCSV(`zarmall-cod-orders-${new Date().toISOString().slice(0, 10)}.csv`, headers, rows);
  };

  // ==================== FULL-PAGE ORDER DETAIL VIEW ====================
  if (selectedOrder) {
    const meta = ORDER_STATUS_META[editStatus];
    const liveOrderPreview: Order = {
      ...selectedOrder,
      status: editStatus,
      courierName: editCourier.trim(),
      trackingNumber: editTracking.trim(),
      adminNotes: editNotes.trim(),
    };

    return (
      <form onSubmit={handleSaveDetails} className="animate-fade-up space-y-5 pb-10">
        {/* Top Clean Page Header */}
        <div className="flex flex-col gap-4 border-b border-[#dedcd6] pb-5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <button
              type="button"
              onClick={() => setSelectedOrder(null)}
              className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-medium text-[#62605b] hover:text-[#2e2e2e]"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Back to Orders
            </button>
            <div className="mt-2 flex flex-wrap items-center gap-2.5">
              <h1 className="font-editorial text-3xl font-medium text-[#2e2e2e] sm:text-4xl">
                {selectedOrder.orderNumber}
              </h1>
              <span
                className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold ${meta.bg} ${meta.text}`}
              >
                <span className={`h-1.5 w-1.5 rounded-full ${meta.dot}`} />
                {meta.label}
              </span>
            </div>
            <p className="mt-1 text-xs text-[#62605b]">
              Placed {formatDateTime(selectedOrder.createdAt)} · Cash on Delivery (PKR)
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <a
              href={buildCustomerWhatsAppLink(selectedOrder)}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full bg-[#3a8241] px-4 py-2 text-xs font-medium text-white hover:bg-[#345837]"
            >
              <MessageCircle className="h-3.5 w-3.5" />
              WhatsApp
            </a>
            <button
              type="button"
              onClick={() => openBatchCodSlipsPdf([liveOrderPreview], 'one-per-a4')}
              className="inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 rounded-full border border-[#dedcd6] bg-white px-4 py-2 text-xs font-medium text-[#2e2e2e] hover:border-[#2e2e2e]"
            >
              <Printer className="h-3.5 w-3.5" />
              Print / PDF Slip
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 rounded-full bg-[#345837] px-5 py-2 text-xs font-semibold text-[#f6f4f0] hover:bg-[#2a472c] disabled:opacity-50"
            >
              <Save className="h-3.5 w-3.5" />
              {saving ? 'Saving...' : 'Save Updates'}
            </button>
          </div>
        </div>

        {savedNotice && (
          <div className="inline-flex items-center gap-2 rounded-full bg-[#e2f5e6] px-4 py-2 text-xs font-semibold text-[#24632b]">
            <CheckCircle2 className="h-4 w-4" /> Order changes saved
          </div>
        )}

        {/* Clean 2-Column Workspace */}
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 lg:gap-6">
          {/* Left Column: Items & Shipping */}
          <div className="space-y-5 lg:col-span-7">
            <section className="rounded-[22px] border border-[#dedcd6] bg-white p-4 sm:rounded-[24px] sm:p-6">
              <h2 className="font-editorial text-2xl font-medium text-[#2e2e2e]">
                Crockery Items ({selectedOrder.items.reduce((s, i) => s + i.quantity, 0)})
              </h2>

              <div className="mt-4 divide-y divide-[#dedcd6]/70">
                {selectedOrder.items.map((item, idx) => (
                  <div key={idx} className="flex items-center gap-3 py-3 first:pt-0 sm:gap-4">
                    <img
                      src={item.image}
                      alt={item.name}
                      className="h-14 w-12 shrink-0 rounded-xl object-cover bg-[#dedcd6] sm:h-16 sm:w-14"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium text-[#2e2e2e]">{item.name}</p>
                      <p className="mt-0.5 text-xs text-[#62605b]">
                        SKU {item.sku}
                        {item.colorName ? ` · Glaze: ${item.colorName}` : ''} · Qty {item.quantity}{' '}
                        × {formatPKR(item.price)}
                      </p>
                    </div>
                    <div className="shrink-0 text-sm font-semibold text-[#2e2e2e]">
                      {formatPKR(item.price * item.quantity)}
                    </div>
                  </div>
                ))}
              </div>

              <div className="mt-4 space-y-1.5 border-t border-[#dedcd6] pt-4 text-xs">
                <div className="flex justify-between text-[#62605b]">
                  <span>Subtotal</span>
                  <span>{formatPKR(selectedOrder.subtotal)}</span>
                </div>
                {selectedOrder.couponCode && selectedOrder.discountAmount ? (
                  <div className="flex justify-between font-medium text-[#3a8241]">
                    <span>Coupon ({selectedOrder.couponCode})</span>
                    <span>−{formatPKR(selectedOrder.discountAmount)}</span>
                  </div>
                ) : null}
                <div className="flex justify-between text-[#62605b]">
                  <span>Delivery</span>
                  <span>
                    {selectedOrder.deliveryFee === 0
                      ? 'FREE'
                      : formatPKR(selectedOrder.deliveryFee)}
                  </span>
                </div>
                <div className="flex justify-between pt-2 text-base font-bold text-[#2e2e2e]">
                  <span>COD Amount to Collect</span>
                  <span className="text-[#345837]">{formatPKR(selectedOrder.total)}</span>
                </div>
              </div>
            </section>

            {selectedOrder.couponCode && (
              <section className="rounded-[22px] border border-[#345837]/25 bg-[#e8f2ea]/55 p-4 sm:rounded-[24px] sm:p-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="text-[10px] font-semibold tracking-[0.12em] text-[#345837] uppercase">
                      Coupon &amp; Partner Commission
                    </div>
                    <div className="mt-1 text-sm font-semibold text-[#2e2e2e]">
                      Code <span className="font-mono">{selectedOrder.couponCode}</span>
                      {selectedOrder.promoterName ? ` · ${selectedOrder.promoterName}` : ''}
                    </div>
                    <div className="mt-0.5 text-xs text-[#49574b]">
                      Customer saved {formatPKR(selectedOrder.discountAmount ?? 0)} · Partner
                      commission: <strong>{formatPKR(selectedOrder.commissionAmount ?? 0)}</strong>
                    </div>
                  </div>
                  {(selectedOrder.commissionAmount ?? 0) > 0 && (
                    <button
                      type="button"
                      onClick={async () => {
                        const nextPaid = !selectedOrder.commissionPaid;
                        await updateOrder(
                          selectedOrder.id,
                          { commissionPaid: nextPaid },
                          selectedOrder.orderNumber
                        );
                        setSelectedOrder({ ...selectedOrder, commissionPaid: nextPaid });
                      }}
                      className={`cursor-pointer rounded-full px-3.5 py-1.5 text-xs font-semibold ${
                        selectedOrder.commissionPaid
                          ? 'bg-[#345837] text-white'
                          : 'border border-[#345837]/40 bg-white text-[#345837]'
                      }`}
                    >
                      {selectedOrder.commissionPaid ? 'Commission Paid ✓' : 'Mark Commission Paid'}
                    </button>
                  )}
                </div>
              </section>
            )}

            <section className="rounded-[22px] border border-[#dedcd6] bg-white p-4 sm:rounded-[24px] sm:p-6">
              <h2 className="font-editorial text-2xl font-medium text-[#2e2e2e]">
                Customer & Shipping Address
              </h2>
              <div className="mt-3 space-y-1 text-sm text-[#4f4d48]">
                <p className="text-base font-semibold text-[#2e2e2e]">
                  {selectedOrder.customerName}
                </p>
                <p className="font-mono text-xs text-[#345837]">
                  {formatPhoneDisplay(selectedOrder.phone)}
                </p>
                <p className="pt-1">{selectedOrder.address}</p>
                <p className="font-medium text-[#2e2e2e]">{selectedOrder.city}, Pakistan</p>
              </div>
              {selectedOrder.deliveryNote && (
                <div className="mt-3 rounded-xl bg-[#f6f4f0] px-3.5 py-2.5 text-xs text-[#2e2e2e]">
                  <strong>Customer Note:</strong> {selectedOrder.deliveryNote}
                </div>
              )}
            </section>
          </div>

          {/* Right Column: Fulfillment & Notes */}
          <div className="lg:col-span-5">
            <section className="space-y-4 rounded-[22px] border border-[#dedcd6] bg-white p-4 sm:rounded-[24px] sm:p-6">
              <div className="flex items-center gap-2">
                <Truck className="h-4 w-4 text-[#345837]" />
                <h2 className="font-editorial text-2xl font-medium text-[#2e2e2e]">
                  Fulfillment & Dispatch
                </h2>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold uppercase">Order Status</label>
                <select
                  value={editStatus}
                  onChange={(e) => setEditStatus(e.target.value as OrderStatus)}
                  className="w-full rounded-xl border border-[#dedcd6] bg-[#f6f4f0]/70 px-4 py-3 text-base outline-none focus:border-[#345837] focus:bg-white sm:text-sm"
                >
                  {ORDER_STATUS_FLOW.map((st) => (
                    <option key={st} value={st}>
                      {ORDER_STATUS_META[st].label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold uppercase">
                  Courier Service
                </label>
                <input
                  list="courier-presets"
                  value={editCourier}
                  onChange={(e) => setEditCourier(e.target.value)}
                  placeholder="PostEx, TCS, Leopards..."
                  className="w-full rounded-xl border border-[#dedcd6] bg-[#f6f4f0]/70 px-4 py-3 text-base outline-none focus:border-[#345837] focus:bg-white sm:text-sm"
                />
                <datalist id="courier-presets">
                  {COURIER_PRESETS.map((c) => (
                    <option key={c} value={c} />
                  ))}
                </datalist>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold uppercase">
                  Tracking / CN Number
                </label>
                <input
                  type="text"
                  value={editTracking}
                  onChange={(e) => setEditTracking(e.target.value)}
                  placeholder="CN-12345678"
                  className="w-full rounded-xl border border-[#dedcd6] bg-[#f6f4f0]/70 px-4 py-3 font-mono text-base outline-none focus:border-[#345837] focus:bg-white sm:text-sm"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold uppercase">
                  Internal Admin Notes
                </label>
                <textarea
                  rows={4}
                  value={editNotes}
                  onChange={(e) => setEditNotes(e.target.value)}
                  placeholder="Confirmation call log, extra bubble wrap notes..."
                  className="w-full resize-none rounded-xl border border-[#dedcd6] bg-[#f6f4f0]/70 px-4 py-3 text-base outline-none focus:border-[#345837] focus:bg-white sm:text-sm"
                />
              </div>
            </section>
          </div>
        </div>
      </form>
    );
  }

  // ==================== CLEAN ORDERS LIST + BULK PROCESSING ====================
  const batchTarget = selectedOrders.length > 0 ? selectedOrders : filtered;
  const selectedCodSum = selectedOrders.reduce((s, o) => s + o.total, 0);

  return (
    <div className="space-y-4 sm:space-y-6">
      {/* Header & Quick Batch PDF Actions */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-editorial text-3xl font-medium text-[#2e2e2e] sm:text-4xl">
            Orders ({orders.length})
          </h1>
          <p className="text-xs text-[#62605b]">
            Select orders to bulk-update status, print all COD slips in 1 PDF, or export courier CSV.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={slipLayout}
            onChange={(e) => setSlipLayout(e.target.value as SlipLayout)}
            aria-label="COD slip page layout"
            className="min-h-[38px] cursor-pointer rounded-full border border-[#dedcd6] bg-white px-3 py-1.5 text-xs font-medium text-[#2e2e2e] outline-none"
          >
            <option value="two-per-a4">2 Slips / A4 PDF</option>
            <option value="one-per-a4">1 Slip / A4 PDF</option>
            <option value="thermal-4x6">4×6 Thermal PDF</option>
          </select>

          <button
            type="button"
            disabled={batchTarget.length === 0}
            onClick={() => openBatchCodSlipsPdf(batchTarget, slipLayout)}
            className="inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 rounded-full bg-[#345837] px-4 py-2 text-xs font-semibold text-[#f6f4f0] transition hover:bg-[#2a472c] disabled:opacity-40"
          >
            <FileText className="h-3.5 w-3.5" />
            {selectedOrders.length > 0
              ? `Selected Slips PDF (${selectedOrders.length})`
              : `All Slips PDF (${filtered.length})`}
          </button>

          <button
            type="button"
            disabled={batchTarget.length === 0}
            onClick={() => openBatchPickListPdf(batchTarget)}
            className="inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 rounded-full border border-[#dedcd6] bg-white px-3.5 py-2 text-xs font-medium text-[#2e2e2e] hover:border-[#345837] disabled:opacity-40"
          >
            <ClipboardList className="h-3.5 w-3.5 text-[#345837]" />
            Pick List PDF
          </button>

          <button
            type="button"
            disabled={batchTarget.length === 0}
            onClick={() => handleExportCSV(batchTarget)}
            className="inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 rounded-full border border-[#dedcd6] bg-white px-3.5 py-2 text-xs font-medium text-[#2e2e2e] hover:border-[#345837] disabled:opacity-40"
          >
            <Download className="h-3.5 w-3.5 text-[#345837]" />
            CSV ({batchTarget.length})
          </button>
        </div>
      </div>

      {/* Feedback Banner */}
      {bulkFeedback && (
        <div className="inline-flex items-center gap-2 rounded-full bg-[#e2f5e6] px-4 py-2 text-xs font-semibold text-[#24632b]">
          <CheckCircle2 className="h-4 w-4" />
          {bulkFeedback}
        </div>
      )}

      {/* Bulk Processing Action Bar (appears when 1+ orders selected) */}
      {selectedOrders.length > 0 && (
        <div className="animate-fade-up rounded-[22px] border border-[#345837]/30 bg-[#2e2e2e] p-4 text-[#f6f4f0] shadow-lg">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-3">
            <div className="flex items-center gap-2 text-xs">
              <Layers className="h-4 w-4 text-[#9fe0a6]" />
              <span className="font-semibold">
                {selectedOrders.length} order(s) selected
              </span>
              <span className="text-[#dedcd6]/70">·</span>
              <span className="text-[#9fe0a6] font-semibold">
                COD {formatPKR(selectedCodSum)}
              </span>
            </div>
            <button
              type="button"
              onClick={clearSelection}
              className="inline-flex cursor-pointer items-center gap-1 rounded-full bg-white/10 px-3 py-1 text-[11px] text-[#dedcd6] hover:bg-white/20"
            >
              <X className="h-3 w-3" /> Clear
            </button>
          </div>

          <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:flex lg:flex-wrap lg:items-center">
            {/* Bulk Status */}
            <div className="flex items-center gap-1.5">
              <select
                value={bulkStatus}
                onChange={(e) => setBulkStatus(e.target.value as OrderStatus)}
                aria-label="Bulk status"
                className="min-h-[38px] flex-1 rounded-full border border-white/15 bg-white/10 px-3 py-1.5 text-xs font-medium text-white outline-none"
              >
                {ORDER_STATUS_FLOW.map((st) => (
                  <option key={st} value={st} className="bg-[#2e2e2e] text-white">
                    Mark: {ORDER_STATUS_META[st].label}
                  </option>
                ))}
              </select>
              <button
                type="button"
                disabled={bulkBusy}
                onClick={handleBulkApplyStatus}
                className="min-h-[38px] shrink-0 cursor-pointer rounded-full bg-[#40ad4b] px-4 py-1.5 text-xs font-semibold text-white hover:bg-[#3a8241] disabled:opacity-50"
              >
                Apply
              </button>
            </div>

            {/* Bulk Courier */}
            <div className="flex items-center gap-1.5">
              <select
                value={bulkCourier}
                onChange={(e) => setBulkCourier(e.target.value)}
                aria-label="Bulk courier"
                className="min-h-[38px] flex-1 rounded-full border border-white/15 bg-white/10 px-3 py-1.5 text-xs font-medium text-white outline-none"
              >
                <option value="" className="bg-[#2e2e2e] text-white">
                  Assign Courier...
                </option>
                {COURIER_PRESETS.map((c) => (
                  <option key={c} value={c} className="bg-[#2e2e2e] text-white">
                    {c}
                  </option>
                ))}
              </select>
              <button
                type="button"
                disabled={bulkBusy || !bulkCourier}
                onClick={handleBulkApplyCourier}
                className="min-h-[38px] shrink-0 cursor-pointer rounded-full border border-white/25 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-white/10 disabled:opacity-40"
              >
                Set
              </button>
            </div>

            {/* Quick PDF & Pick List */}
            <div className="flex flex-wrap gap-2 sm:col-span-2 lg:ml-auto">
              <button
                type="button"
                onClick={() => openBatchCodSlipsPdf(selectedOrders, slipLayout)}
                className="inline-flex min-h-[38px] flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-full bg-[#f6f4f0] px-4 py-1.5 text-xs font-semibold text-[#2e2e2e] hover:bg-white lg:flex-none"
              >
                <Printer className="h-3.5 w-3.5 text-[#345837]" />
                Print {selectedOrders.length} Slips (1 PDF)
              </button>
              <button
                type="button"
                onClick={() => openBatchPickListPdf(selectedOrders)}
                className="inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 rounded-full border border-white/25 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-white/10"
              >
                <ClipboardList className="h-3.5 w-3.5" />
                Pick List
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Status Filter Pills */}
      <div className="no-scrollbar flex gap-2 overflow-x-auto pb-1 sm:flex-wrap sm:overflow-visible">
        <button
          type="button"
          onClick={() => setStatusFilter('all')}
          className={`shrink-0 cursor-pointer rounded-full px-3.5 py-1.5 text-xs font-medium transition ${
            statusFilter === 'all'
              ? 'bg-[#2e2e2e] text-[#f6f4f0]'
              : 'border border-[#dedcd6] bg-white text-[#62605b] hover:text-[#2e2e2e]'
          }`}
        >
          All ({counts.all})
        </button>
        {ORDER_STATUS_FLOW.map((st) => (
          <button
            key={st}
            type="button"
            onClick={() => setStatusFilter(st)}
            className={`shrink-0 cursor-pointer rounded-full px-3.5 py-1.5 text-xs font-medium capitalize transition ${
              statusFilter === st
                ? 'bg-[#345837] text-[#f6f4f0]'
                : 'border border-[#dedcd6] bg-white text-[#62605b] hover:text-[#2e2e2e]'
            }`}
          >
            {st} ({counts[st] ?? 0})
          </button>
        ))}
      </div>

      {/* Search + Mobile Select-All Bar */}
      <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative w-full sm:max-w-md">
          <Search className="pointer-events-none absolute top-1/2 left-4 h-4 w-4 -translate-y-1/2 text-[#62605b]" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search order ID, name, phone, city..."
            className="w-full rounded-full border border-[#dedcd6] bg-white py-2.5 pr-4 pl-11 text-base text-[#2e2e2e] outline-none focus:border-[#345837] sm:text-sm"
          />
        </div>

        {filtered.length > 0 && (
          <label className="inline-flex cursor-pointer items-center gap-2 self-start rounded-full border border-[#dedcd6] bg-white px-3.5 py-2 text-xs font-medium text-[#2e2e2e] md:hidden">
            <input
              type="checkbox"
              checked={allFilteredSelected}
              onChange={toggleSelectAllFiltered}
              className="h-4 w-4 accent-[#345837]"
            />
            Select all {filtered.length} shown
          </label>
        )}
      </div>

      {/* Mobile Orders Card List */}
      <div className="space-y-3 md:hidden">
        {filtered.length === 0 ? (
          <div className="rounded-[22px] border border-[#dedcd6] bg-white px-5 py-10 text-center text-sm text-[#62605b]">
            No orders match your filter.
          </div>
        ) : (
          filtered.map((order) => {
            const meta = ORDER_STATUS_META[order.status];
            const checked = selectedIds.has(order.id);
            return (
              <div
                key={order.id}
                className={`space-y-3 rounded-[22px] border bg-white p-4 transition ${
                  checked ? 'border-[#345837] ring-1 ring-[#345837]/25' : 'border-[#dedcd6]'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-start gap-2.5">
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleSelect(order.id)}
                      aria-label={`Select order ${order.orderNumber}`}
                      className="mt-1 h-4 w-4 shrink-0 cursor-pointer accent-[#345837]"
                    />
                    <div>
                      <div className="font-mono text-xs font-bold text-[#2e2e2e]">
                        {order.orderNumber}
                      </div>
                      <div className="mt-0.5 text-sm font-semibold text-[#2e2e2e]">
                        {order.customerName}
                      </div>
                      <div className="text-xs text-[#62605b]">
                        {formatPhoneDisplay(order.phone)} · {order.city}
                      </div>
                    </div>
                  </div>
                  <div className="shrink-0 text-right">
                    <div className="text-sm font-bold text-[#2e2e2e]">{formatPKR(order.total)}</div>
                    <div className="text-[10px] text-[#62605b]">
                      {formatDateShort(order.createdAt)}
                    </div>
                  </div>
                </div>

                <div
                  onClick={() => openOrderPage(order)}
                  className="cursor-pointer space-y-2 rounded-xl bg-[#f6f4f0] p-2.5 text-xs text-[#4f4d48]"
                >
                  {order.items.map((item, i) => (
                    <div key={i} className="flex items-center gap-2.5">
                      {item.image ? (
                        <img
                          src={item.image}
                          alt={item.name}
                          loading="lazy"
                          className="h-10 w-10 shrink-0 rounded-lg border border-[#dedcd6]/80 bg-[#dedcd6] object-cover"
                        />
                      ) : (
                        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[#dedcd6] text-[10px] font-semibold text-[#62605b]">
                          {item.quantity}×
                        </div>
                      )}
                      <div className="min-w-0 flex-1">
                        <div className="truncate font-medium text-[#2e2e2e]">
                          <span className="font-bold text-[#345837]">{item.quantity}×</span>{' '}
                          {item.name}
                        </div>
                        <div className="mt-0.5 flex items-center gap-1.5 text-[11px] text-[#62605b]">
                          {item.colorName && (
                            <span className="inline-flex items-center gap-1">
                              {item.colorHex && (
                                <span
                                  className="inline-block h-2.5 w-2.5 rounded-full border border-black/15"
                                  style={{ backgroundColor: item.colorHex }}
                                />
                              )}
                              {item.colorName}
                            </span>
                          )}
                          {item.colorName && <span>·</span>}
                          <span>{formatPKR(item.price * item.quantity)}</span>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>

                <div className="flex items-center justify-between gap-2 pt-0.5">
                  <select
                    value={order.status}
                    onChange={(e) =>
                      handleQuickStatusChange(order, e.target.value as OrderStatus)
                    }
                    className={`min-h-[38px] flex-1 cursor-pointer rounded-full border-0 px-3 py-1.5 text-xs font-semibold outline-none ${meta.bg} ${meta.text}`}
                  >
                    {ORDER_STATUS_FLOW.map((s) => (
                      <option key={s} value={s} className="bg-white text-[#2e2e2e]">
                        {ORDER_STATUS_META[s].label}
                      </option>
                    ))}
                  </select>

                  <a
                    href={buildCustomerWhatsAppLink(order)}
                    target="_blank"
                    rel="noopener noreferrer"
                    title="WhatsApp Customer"
                    className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[#dedcd6] text-[#3a8241]"
                  >
                    <MessageCircle className="h-4 w-4" />
                  </a>
                  <button
                    type="button"
                    onClick={() => openOrderPage(order)}
                    className="min-h-[38px] shrink-0 cursor-pointer rounded-full bg-[#2e2e2e] px-4 py-1.5 text-xs font-medium text-[#f6f4f0]"
                  >
                    Manage
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Desktop Orders Table with Multi-Select */}
      <div className="hidden overflow-hidden rounded-[24px] border border-[#dedcd6] bg-white md:block">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-[#dedcd6] bg-[#efede7]/70 text-[11px] font-semibold tracking-[0.1em] text-[#62605b] uppercase">
              <tr>
                <th className="w-10 px-4 py-3.5">
                  <input
                    type="checkbox"
                    checked={allFilteredSelected}
                    onChange={toggleSelectAllFiltered}
                    aria-label="Select all orders"
                    className="h-4 w-4 cursor-pointer accent-[#345837]"
                  />
                </th>
                <th className="px-4 py-3.5">Order</th>
                <th className="px-4 py-3.5">Customer</th>
                <th className="px-4 py-3.5">Items</th>
                <th className="px-4 py-3.5">COD Total</th>
                <th className="px-4 py-3.5">Status</th>
                <th className="px-4 py-3.5 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#dedcd6]/70">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-6 py-12 text-center text-sm text-[#62605b]">
                    No orders match your filter.
                  </td>
                </tr>
              ) : (
                filtered.map((order) => {
                  const meta = ORDER_STATUS_META[order.status];
                  const checked = selectedIds.has(order.id);
                  return (
                    <tr
                      key={order.id}
                      className={`transition ${
                        checked ? 'bg-[#e8f2ea]/45' : 'hover:bg-[#f6f4f0]/70'
                      }`}
                    >
                      <td className="px-4 py-4 align-top">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleSelect(order.id)}
                          aria-label={`Select order ${order.orderNumber}`}
                          className="mt-0.5 h-4 w-4 cursor-pointer accent-[#345837]"
                        />
                      </td>
                      <td className="px-4 py-4 align-top">
                        <div className="font-mono text-xs font-bold text-[#2e2e2e]">
                          {order.orderNumber}
                        </div>
                        <div className="mt-0.5 text-[11px] text-[#62605b]">
                          {formatDateShort(order.createdAt)}
                        </div>
                        {order.courierName && (
                          <div className="mt-1 inline-block rounded bg-[#efede7] px-1.5 py-0.5 text-[10px] font-medium text-[#2e2e2e]">
                            {order.courierName}
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-4 align-top">
                        <div className="font-medium text-[#2e2e2e]">{order.customerName}</div>
                        <div className="text-xs text-[#62605b]">
                          {formatPhoneDisplay(order.phone)} · {order.city}
                        </div>
                      </td>
                      <td className="px-4 py-4 align-top">
                        <div className="max-w-xs space-y-2 text-xs text-[#4f4d48]">
                          {order.items.map((item, i) => (
                            <div key={i} className="flex items-center gap-2.5">
                              {item.image ? (
                                <img
                                  src={item.image}
                                  alt={item.name}
                                  loading="lazy"
                                  className="h-10 w-10 shrink-0 rounded-lg border border-[#dedcd6]/80 bg-[#dedcd6] object-cover"
                                />
                              ) : (
                                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[#dedcd6] text-[10px] font-semibold text-[#62605b]">
                                  {item.quantity}×
                                </div>
                              )}
                              <div className="min-w-0 flex-1">
                                <div className="truncate font-medium text-[#2e2e2e]">
                                  <span className="font-bold text-[#345837]">{item.quantity}×</span>{' '}
                                  {item.name}
                                </div>
                                {item.colorName && (
                                  <div className="mt-0.5 flex items-center gap-1 text-[11px] text-[#62605b]">
                                    {item.colorHex && (
                                      <span
                                        className="inline-block h-2.5 w-2.5 rounded-full border border-black/15"
                                        style={{ backgroundColor: item.colorHex }}
                                      />
                                    )}
                                    <span className="truncate">{item.colorName}</span>
                                  </div>
                                )}
                              </div>
                            </div>
                          ))}
                        </div>
                      </td>
                      <td className="px-4 py-4 align-top">
                        <div className="font-semibold text-[#2e2e2e]">{formatPKR(order.total)}</div>
                        <div className="text-[11px] text-[#3a8241]">Cash on Delivery</div>
                        {order.couponCode && (
                          <div className="mt-1 inline-block rounded bg-[#e8f2ea] px-1.5 py-0.5 font-mono text-[10px] font-semibold text-[#345837]">
                            {order.couponCode}
                            {order.commissionAmount ? ` · +${formatPKR(order.commissionAmount)}` : ''}
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-4 align-top">
                        <select
                          value={order.status}
                          onChange={(e) =>
                            handleQuickStatusChange(order, e.target.value as OrderStatus)
                          }
                          aria-label={`Change status for ${order.orderNumber}`}
                          className={`cursor-pointer rounded-full border-0 px-3 py-1.5 text-xs font-semibold outline-none ${meta.bg} ${meta.text}`}
                        >
                          {ORDER_STATUS_FLOW.map((s) => (
                            <option key={s} value={s} className="bg-white text-[#2e2e2e]">
                              {ORDER_STATUS_META[s].label}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="px-4 py-4 text-right align-top">
                        <div className="inline-flex items-center gap-1.5">
                          <a
                            href={buildCustomerWhatsAppLink(order)}
                            target="_blank"
                            rel="noopener noreferrer"
                            title="WhatsApp Customer"
                            className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-[#dedcd6] text-[#3a8241] hover:border-[#3a8241] hover:bg-[#e8f2ea]"
                          >
                            <MessageCircle className="h-3.5 w-3.5" />
                          </a>
                          <button
                            type="button"
                            onClick={() => openOrderPage(order)}
                            className="cursor-pointer rounded-full border border-[#dedcd6] bg-[#f6f4f0] px-3.5 py-1.5 text-xs font-medium text-[#2e2e2e] hover:border-[#2e2e2e]"
                          >
                            Manage
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
