import React, { useMemo, useState } from 'react';
import { ArrowLeft, CheckCircle2, Download, MessageCircle, Save, Search } from 'lucide-react';
import { CustomerSummary, CustomerTag } from '../../types';
import {
  downloadCSV,
  formatDateShort,
  formatPhoneDisplay,
  formatPKR,
  ORDER_STATUS_META,
  toWhatsAppNumber,
} from '../../lib/format';
import { saveCustomerNote } from '../../lib/dataService';

interface CustomersManagerProps {
  customers: CustomerSummary[];
}

const TAG_OPTIONS: CustomerTag[] = ['New', 'Verified', 'Repeat', 'VIP', 'Caution'];

const TAG_STYLE: Record<CustomerTag, string> = {
  VIP: 'bg-[#345837] text-[#f6f4f0]',
  Repeat: 'bg-[#e8f2ea] text-[#345837]',
  Verified: 'bg-[#e6eef2] text-[#285266]',
  New: 'bg-[#efede7] text-[#62605b]',
  Caution: 'bg-[#f5e7e6] text-[#8a322d]',
};

export const CustomersManager: React.FC<CustomersManagerProps> = ({ customers }) => {
  const [search, setSearch] = useState('');
  const [tagFilter, setTagFilter] = useState<'all' | CustomerTag>('all');
  const [selected, setSelected] = useState<CustomerSummary | null>(null);
  const [editTag, setEditTag] = useState<CustomerTag>('New');
  const [editNote, setEditNote] = useState('');
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);

  const openCustomerPage = (cust: CustomerSummary) => {
    setSelected(cust);
    setEditTag(cust.tag);
    setEditNote(cust.note);
    setSavedNotice(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return customers.filter((c) => {
      if (tagFilter !== 'all' && c.tag !== tagFilter) return false;
      if (!q) return true;
      return (
        c.name.toLowerCase().includes(q) ||
        c.phone.toLowerCase().includes(q) ||
        c.normalizedPhone.includes(q) ||
        c.city.toLowerCase().includes(q)
      );
    });
  }, [customers, search, tagFilter]);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selected) return;
    setSaving(true);
    try {
      await saveCustomerNote(selected.normalizedPhone, editTag, editNote);
      setSelected({ ...selected, tag: editTag, note: editNote });
      setSavedNotice(true);
      setTimeout(() => setSavedNotice(false), 1800);
    } finally {
      setSaving(false);
    }
  };

  const handleExportCustomers = () => {
    const headers = [
      'Customer Name',
      'Phone',
      'City',
      'Latest Address',
      'Tag',
      'Total Orders',
      'Delivered',
      'Cancelled/RTO',
      'Total Spent (PKR)',
      'Last Order',
      'Notes',
    ];
    const rows = filtered.map((c) => [
      c.name,
      formatPhoneDisplay(c.phone),
      c.city,
      c.latestAddress,
      c.tag,
      c.totalOrders,
      c.deliveredOrders,
      c.cancelledOrReturned,
      c.totalSpent,
      formatDateShort(c.lastOrderDate),
      c.note,
    ]);
    downloadCSV(`zarmall-customers-${new Date().toISOString().slice(0, 10)}.csv`, headers, rows);
  };

  // ==================== FULL-PAGE CUSTOMER PROFILE VIEW ====================
  if (selected) {
    return (
      <div className="animate-fade-up space-y-6 pb-10">
        {/* Top Clean Header */}
        <div className="flex flex-col gap-4 border-b border-[#dedcd6] pb-5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <button
              type="button"
              onClick={() => setSelected(null)}
              className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-medium text-[#62605b] hover:text-[#2e2e2e]"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Back to Customers
            </button>
            <div className="mt-2 flex flex-wrap items-center gap-3">
              <h1 className="font-editorial text-3xl font-medium text-[#2e2e2e] sm:text-4xl">
                {selected.name}
              </h1>
              <span
                className={`inline-flex rounded-full px-3 py-1 text-xs font-semibold ${TAG_STYLE[editTag]}`}
              >
                {editTag}
              </span>
            </div>
            <p className="mt-1 text-xs text-[#62605b]">
              {formatPhoneDisplay(selected.phone)} · {selected.city}, Pakistan
            </p>
          </div>

          <a
            href={`https://wa.me/${toWhatsAppNumber(selected.phone)}`}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 self-start rounded-full bg-[#3a8241] px-5 py-2.5 text-xs font-medium text-white hover:bg-[#345837]"
          >
            <MessageCircle className="h-4 w-4" />
            Message on WhatsApp
          </a>
        </div>

        {/* Summary KPI Row */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="rounded-[22px] border border-[#dedcd6] bg-white p-5">
            <div className="text-xs text-[#62605b]">Lifetime COD Spend</div>
            <div className="mt-2 text-2xl font-bold text-[#345837]">
              {formatPKR(selected.totalSpent)}
            </div>
          </div>
          <div className="rounded-[22px] border border-[#dedcd6] bg-white p-5">
            <div className="text-xs text-[#62605b]">Delivery Record</div>
            <div className="mt-2 text-2xl font-bold text-[#2e2e2e]">
              {selected.deliveredOrders} / {selected.totalOrders} Delivered
            </div>
            {selected.cancelledOrReturned > 0 && (
              <div className="mt-1 text-xs text-[#8a322d]">
                {selected.cancelledOrReturned} cancelled or returned
              </div>
            )}
          </div>
          <div className="rounded-[22px] border border-[#dedcd6] bg-white p-5">
            <div className="text-xs text-[#62605b]">Latest Delivery Address</div>
            <div className="mt-2 text-xs leading-relaxed font-medium text-[#2e2e2e]">
              {selected.latestAddress}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Left: Order History */}
          <section className="rounded-[24px] border border-[#dedcd6] bg-white p-5 sm:p-6 lg:col-span-7">
            <h2 className="font-editorial text-2xl font-medium text-[#2e2e2e]">
              Order History ({selected.orders.length})
            </h2>
            <div className="mt-4 divide-y divide-[#dedcd6]/70">
              {selected.orders.map((ord) => {
                const meta = ORDER_STATUS_META[ord.status];
                return (
                  <div key={ord.id} className="space-y-1.5 py-4 first:pt-0">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-mono text-xs font-bold text-[#2e2e2e]">
                        {ord.orderNumber}
                      </span>
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[10px] font-semibold ${meta.bg} ${meta.text}`}
                      >
                        {meta.label}
                      </span>
                    </div>
                    <div className="space-y-1.5 pt-1">
                      {ord.items.map((item, idx) => (
                        <div key={idx} className="flex items-center gap-2.5 text-xs text-[#4f4d48]">
                          {item.image && (
                            <img
                              src={item.image}
                              alt={item.name}
                              loading="lazy"
                              className="h-9 w-9 shrink-0 rounded-lg border border-[#dedcd6]/80 bg-[#dedcd6] object-cover"
                            />
                          )}
                          <div className="min-w-0 flex-1 truncate">
                            <span className="font-semibold text-[#345837]">{item.quantity}×</span>{' '}
                            <span className="text-[#2e2e2e]">{item.name}</span>
                            {item.colorName ? ` (${item.colorName})` : ''}
                          </div>
                        </div>
                      ))}
                    </div>
                    <div className="flex justify-between text-xs text-[#62605b]">
                      <span>{formatDateShort(ord.createdAt)}</span>
                      <span className="font-semibold text-[#2e2e2e]">{formatPKR(ord.total)}</span>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Right: CRM Tag & Notes */}
          <form
            onSubmit={handleSaveProfile}
            className="space-y-4 rounded-[24px] border border-[#dedcd6] bg-white p-5 sm:p-6 lg:col-span-5"
          >
            <h2 className="font-editorial text-2xl font-medium text-[#2e2e2e]">
              CRM Tag & Notes
            </h2>

            <div className="flex flex-wrap gap-2">
              {TAG_OPTIONS.map((tag) => (
                <button
                  key={tag}
                  type="button"
                  onClick={() => setEditTag(tag)}
                  className={`cursor-pointer rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                    editTag === tag
                      ? TAG_STYLE[tag]
                      : 'border border-[#dedcd6] bg-[#f6f4f0] text-[#62605b]'
                  }`}
                >
                  {tag}
                </button>
              ))}
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase">
                Private Notes
              </label>
              <textarea
                rows={4}
                value={editNote}
                onChange={(e) => setEditNote(e.target.value)}
                placeholder="Preferences, preferred delivery time, COD reliability notes..."
                className="w-full resize-none rounded-xl border border-[#dedcd6] bg-[#f6f4f0]/70 px-4 py-3 text-base outline-none focus:border-[#345837] focus:bg-white sm:text-sm"
              />
            </div>

            <div className="flex items-center justify-between pt-1">
              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#3a8241]">
                {savedNotice && (
                  <>
                    <CheckCircle2 className="h-4 w-4" /> Saved
                  </>
                )}
              </span>
              <button
                type="submit"
                disabled={saving}
                className="inline-flex cursor-pointer items-center gap-2 rounded-full bg-[#345837] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#2a472c] disabled:opacity-50"
              >
                <Save className="h-3.5 w-3.5" />
                {saving ? 'Saving...' : 'Save CRM Profile'}
              </button>
            </div>
          </form>
        </div>
      </div>
    );
  }

  // ==================== CLEAN CUSTOMER DIRECTORY LIST ====================
  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-editorial text-3xl font-medium text-[#2e2e2e] sm:text-4xl">
            Customers ({customers.length})
          </h1>
          <p className="text-xs text-[#62605b]">
            Auto-tracked from COD orders—spot repeat VIPs and flag cancelled/RTO numbers.
          </p>
        </div>

        <button
          type="button"
          onClick={handleExportCustomers}
          className="inline-flex cursor-pointer items-center gap-2 self-start rounded-full border border-[#dedcd6] bg-white px-4 py-2.5 text-xs font-medium text-[#2e2e2e] hover:border-[#345837]"
        >
          <Download className="h-3.5 w-3.5 text-[#345837]" />
          Export Customers CSV ({filtered.length})
        </button>
      </div>

      {/* Filters */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="no-scrollbar flex gap-2 overflow-x-auto pb-1 sm:flex-wrap sm:overflow-visible">
          <button
            type="button"
            onClick={() => setTagFilter('all')}
            className={`shrink-0 cursor-pointer rounded-full px-3.5 py-1.5 text-xs font-medium ${
              tagFilter === 'all'
                ? 'bg-[#2e2e2e] text-[#f6f4f0]'
                : 'border border-[#dedcd6] bg-white text-[#62605b]'
            }`}
          >
            All ({customers.length})
          </button>
          {TAG_OPTIONS.map((tag) => (
            <button
              key={tag}
              type="button"
              onClick={() => setTagFilter(tag)}
              className={`shrink-0 cursor-pointer rounded-full px-3.5 py-1.5 text-xs font-medium ${
                tagFilter === tag
                  ? 'bg-[#345837] text-[#f6f4f0]'
                  : 'border border-[#dedcd6] bg-white text-[#62605b]'
              }`}
            >
              {tag} ({customers.filter((c) => c.tag === tag).length})
            </button>
          ))}
        </div>

        <div className="relative w-full sm:max-w-xs">
          <Search className="pointer-events-none absolute top-1/2 left-4 h-4 w-4 -translate-y-1/2 text-[#62605b]" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search name, phone, city..."
            className="w-full rounded-full border border-[#dedcd6] bg-white py-2 pr-4 pl-10 text-base outline-none focus:border-[#345837] sm:text-sm"
          />
        </div>
      </div>

      {/* Mobile Customer Cards */}
      <div className="space-y-3 md:hidden">
        {filtered.length === 0 ? (
          <div className="rounded-[22px] border border-[#dedcd6] bg-white px-5 py-10 text-center text-sm text-[#62605b]">
            No customers found.
          </div>
        ) : (
          filtered.map((cust) => (
            <div
              key={cust.normalizedPhone}
              className="space-y-2.5 rounded-[22px] border border-[#dedcd6] bg-white p-4"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="text-sm font-semibold text-[#2e2e2e]">{cust.name}</div>
                  <div className="text-xs text-[#62605b]">
                    {formatPhoneDisplay(cust.phone)} · {cust.city}
                  </div>
                </div>
                <span
                  className={`inline-flex rounded-full px-2.5 py-1 text-[10px] font-semibold ${TAG_STYLE[cust.tag]}`}
                >
                  {cust.tag}
                </span>
              </div>

              <div className="flex items-center justify-between text-xs text-[#62605b]">
                <span>
                  <strong className="text-[#2e2e2e]">{cust.totalOrders}</strong> orders ·{' '}
                  <span className="text-[#3a8241]">{cust.deliveredOrders} delivered</span>
                </span>
                <span className="font-bold text-[#2e2e2e]">{formatPKR(cust.totalSpent)}</span>
              </div>

              <div className="flex items-center justify-between border-t border-[#dedcd6]/70 pt-2.5">
                <span className="text-[11px] text-[#62605b]">
                  Last: {formatDateShort(cust.lastOrderDate)}
                </span>
                <button
                  type="button"
                  onClick={() => openCustomerPage(cust)}
                  className="cursor-pointer rounded-full border border-[#dedcd6] bg-[#f6f4f0] px-4 py-1.5 text-xs font-medium text-[#2e2e2e]"
                >
                  View Profile
                </button>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Desktop Customer Table */}
      <div className="hidden overflow-hidden rounded-[24px] border border-[#dedcd6] bg-white md:block">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-[#dedcd6] bg-[#efede7]/70 text-[11px] font-semibold tracking-[0.1em] text-[#62605b] uppercase">
              <tr>
                <th className="px-5 py-3.5">Customer</th>
                <th className="px-5 py-3.5">City</th>
                <th className="px-5 py-3.5">Orders Health</th>
                <th className="px-5 py-3.5">Lifetime Value</th>
                <th className="px-5 py-3.5">Tag</th>
                <th className="px-5 py-3.5 text-right">Profile</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#dedcd6]/70">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-6 py-12 text-center text-sm text-[#62605b]">
                    No customers found.
                  </td>
                </tr>
              ) : (
                filtered.map((cust) => (
                  <tr key={cust.normalizedPhone} className="transition hover:bg-[#f6f4f0]/70">
                    <td className="px-5 py-4">
                      <div className="font-medium text-[#2e2e2e]">{cust.name}</div>
                      <div className="text-xs text-[#62605b]">
                        {formatPhoneDisplay(cust.phone)}
                      </div>
                    </td>
                    <td className="px-5 py-4 text-xs font-medium text-[#4f4d48]">{cust.city}</td>
                    <td className="px-5 py-4 text-xs">
                      <div className="font-medium text-[#2e2e2e]">{cust.totalOrders} total</div>
                      <div className="text-[11px] text-[#62605b]">
                        <span className="text-[#3a8241]">{cust.deliveredOrders} delivered</span>
                        {cust.cancelledOrReturned > 0 && (
                          <span className="ml-2 text-[#8a322d]">
                            · {cust.cancelledOrReturned} cancelled/RTO
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="px-5 py-4">
                      <div className="font-semibold text-[#2e2e2e]">
                        {formatPKR(cust.totalSpent)}
                      </div>
                      <div className="text-[11px] text-[#62605b]">
                        Last: {formatDateShort(cust.lastOrderDate)}
                      </div>
                    </td>
                    <td className="px-5 py-4">
                      <span
                        className={`inline-flex rounded-full px-3 py-1 text-[11px] font-semibold ${TAG_STYLE[cust.tag]}`}
                      >
                        {cust.tag}
                      </span>
                    </td>
                    <td className="px-5 py-4 text-right">
                      <button
                        type="button"
                        onClick={() => openCustomerPage(cust)}
                        className="cursor-pointer rounded-full border border-[#dedcd6] bg-[#f6f4f0] px-3.5 py-1.5 text-xs font-medium text-[#2e2e2e] hover:border-[#2e2e2e]"
                      >
                        View
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
