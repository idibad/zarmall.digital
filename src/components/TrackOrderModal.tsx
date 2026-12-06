import React, { useState } from 'react';
import { PackageCheck, Search, Truck, X } from 'lucide-react';
import { Order } from '../types';
import { lookupCustomerOrders } from '../lib/dataService';
import { formatDateTime, formatPKR, ORDER_STATUS_META } from '../lib/format';

interface TrackOrderModalProps {
  open: boolean;
  onClose: () => void;
}

const TIMELINE_STEPS = [
  { step: 1, label: 'Placed' },
  { step: 2, label: 'Confirmed' },
  { step: 3, label: 'Packed' },
  { step: 4, label: 'Dispatched' },
  { step: 5, label: 'Delivered' },
];

export const TrackOrderModal: React.FC<TrackOrderModalProps> = ({ open, onClose }) => {
  const [queryText, setQueryText] = useState('');
  const [loading, setLoading] = useState(false);
  const [searched, setSearched] = useState(false);
  const [results, setResults] = useState<Order[]>([]);

  if (!open) return null;

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!queryText.trim()) return;
    setLoading(true);
    setSearched(true);
    try {
      const found = await lookupCustomerOrders(queryText);
      setResults(found);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-[#2e2e2e]/50 backdrop-blur-sm sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="animate-fade-up max-h-[88dvh] w-full max-w-xl overflow-y-auto rounded-t-[28px] border border-[#dedcd6] bg-[#f6f4f0] p-5 pb-[max(1.5rem,env(safe-area-inset-bottom))] shadow-2xl sm:rounded-[28px] sm:p-8"
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <span className="text-[11px] font-semibold tracking-[0.14em] text-[#345837] uppercase">
              Nationwide COD Tracking
            </span>
            <h2 className="mt-1 font-editorial text-3xl font-medium text-[#2e2e2e]">
              Track Your Order
            </h2>
            <p className="mt-1 text-sm text-[#62605b]">
              Enter your Order ID (e.g., <span className="font-mono text-xs">ZRM-2026-1004</span>) to check live status.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border border-[#dedcd6] text-[#2e2e2e] hover:bg-[#2e2e2e] hover:text-[#f6f4f0]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSearch} className="mt-5 flex gap-2">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute top-1/2 left-4 h-4 w-4 -translate-y-1/2 text-[#62605b]" />
            <input
              type="text"
              value={queryText}
              onChange={(e) => setQueryText(e.target.value)}
              placeholder="ZRM-2026-1004 or 0321-8451920"
              className="w-full rounded-full border border-[#dedcd6] bg-white py-3 pr-4 pl-11 text-base text-[#2e2e2e] outline-none focus:border-[#345837] sm:text-sm"
            />
          </div>
          <button
            type="submit"
            disabled={loading}
            className="cursor-pointer rounded-full bg-[#345837] px-6 py-3 text-sm font-medium text-[#f6f4f0] hover:bg-[#2a472c] disabled:opacity-50"
          >
            {loading ? 'Checking...' : 'Track'}
          </button>
        </form>

        <div className="mt-6 space-y-4">
          {searched && !loading && results.length === 0 && (
            <div className="rounded-2xl border border-[#dedcd6] bg-[#efede7]/70 p-6 text-center text-sm text-[#62605b]">
              No order found matching <strong>{queryText}</strong>. Please double-check your Order ID or phone number.
            </div>
          )}

          {results.map((order) => {
            const meta = ORDER_STATUS_META[order.status];
            return (
              <div
                key={order.id}
                className="rounded-2xl border border-[#dedcd6] bg-white p-5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="font-mono text-sm font-bold text-[#2e2e2e]">
                      {order.orderNumber}
                    </span>
                    <p className="text-xs text-[#62605b]">
                      Placed {formatDateTime(order.createdAt)} · {order.city}
                    </p>
                  </div>
                  <span
                    className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold ${meta.bg} ${meta.text}`}
                  >
                    <span className={`h-1.5 w-1.5 rounded-full ${meta.dot}`} />
                    {meta.label}
                  </span>
                </div>

                {/* Progress Timeline */}
                {meta.step > 0 && (
                  <div className="mt-5 grid grid-cols-5 gap-1.5">
                    {TIMELINE_STEPS.map((s) => {
                      const done = meta.step >= s.step;
                      return (
                        <div key={s.step} className="text-center">
                          <div
                            className={`h-1.5 rounded-full transition-colors ${
                              done ? 'bg-[#3a8241]' : 'bg-[#dedcd6]'
                            }`}
                          />
                          <span
                            className={`mt-1.5 block text-[10px] font-medium ${
                              done ? 'text-[#2e2e2e]' : 'text-[#9a968d]'
                            }`}
                          >
                            {s.label}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                )}

                {order.trackingNumber && (
                  <div className="mt-4 flex items-center gap-2 rounded-xl bg-[#efede7]/80 px-3.5 py-2.5 text-xs text-[#2e2e2e]">
                    <Truck className="h-4 w-4 text-[#345837]" />
                    <span>
                      Courier: <strong>{order.courierName || 'Partner Courier'}</strong> · Tracking:{' '}
                      <strong className="font-mono">{order.trackingNumber}</strong>
                    </span>
                  </div>
                )}

                <div className="mt-4 space-y-1.5 border-t border-[#dedcd6] pt-3 text-xs">
                  {order.items.map((item, idx) => (
                    <div key={idx} className="flex justify-between text-[#4f4d48]">
                      <span>
                        {item.name}
                        {item.colorName ? ` (${item.colorName})` : ''} × {item.quantity}
                      </span>
                      <span className="font-medium text-[#2e2e2e]">
                        {formatPKR(item.price * item.quantity)}
                      </span>
                    </div>
                  ))}
                  <div className="flex justify-between pt-2 text-sm font-semibold text-[#2e2e2e]">
                    <span className="inline-flex items-center gap-1.5">
                      <PackageCheck className="h-4 w-4 text-[#3a8241]" />
                      Total COD
                    </span>
                    <span>{formatPKR(order.total)}</span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
