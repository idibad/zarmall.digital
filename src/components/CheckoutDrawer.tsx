import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Banknote,
  CheckCircle2,
  Copy,
  MessageCircle,
  Minus,
  Plus,
  ShieldCheck,
  ShoppingBag,
  Tag,
  Trash2,
  X,
} from 'lucide-react';
import { CartItem, Coupon, Order, StoreSettings } from '../types';
import {
  buildWhatsAppOrderLink,
  formatPKR,
  isValidPakistanPhone,
  PAKISTAN_CITIES,
} from '../lib/format';
import {
  calculateCouponAmounts,
  createOrder,
  validateCouponCode,
} from '../lib/dataService';

interface CheckoutDrawerProps {
  open: boolean;
  initialMode: 'bag' | 'checkout';
  items: CartItem[];
  isQuickOrder: boolean;
  settings: StoreSettings;
  onClose: () => void;
  onUpdateQty: (index: number, delta: number) => void;
  onRemoveItem: (index: number) => void;
  onOrderPlaced: (order: Order, wasQuickOrder: boolean) => void;
}

export const CheckoutDrawer: React.FC<CheckoutDrawerProps> = ({
  open,
  initialMode,
  items,
  isQuickOrder,
  settings,
  onClose,
  onUpdateQty,
  onRemoveItem,
  onOrderPlaced,
}) => {
  const [step, setStep] = useState<'bag' | 'checkout' | 'success'>(initialMode);
  const [customerName, setCustomerName] = useState('');
  const [phone, setPhone] = useState('');
  const [city, setCity] = useState('Lahore');
  const [customCity, setCustomCity] = useState('');
  const [address, setAddress] = useState('');
  const [deliveryNote, setDeliveryNote] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [confirmedOrder, setConfirmedOrder] = useState<Order | null>(null);
  const [copiedId, setCopiedId] = useState(false);

  // Coupon state
  const [couponInput, setCouponInput] = useState('');
  const [appliedCoupon, setAppliedCoupon] = useState<Coupon | null>(null);
  const [couponError, setCouponError] = useState('');
  const [checkingCoupon, setCheckingCoupon] = useState(false);

  useEffect(() => {
    if (open) {
      setStep(initialMode);
      setError('');
      setCouponError('');
      setConfirmedOrder(null);
      setCopiedId(false);
    }
  }, [open, initialMode]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const subtotal = items.reduce((sum, item) => sum + item.price * item.quantity, 0);

  // Live coupon math (auto-respects minOrderAmount if user edits quantity in checkout)
  const couponMeetsMin =
    !appliedCoupon?.minOrderAmount || subtotal >= appliedCoupon.minOrderAmount;
  const activeCoupon = appliedCoupon && couponMeetsMin ? appliedCoupon : null;
  const { discountAmount, commissionAmount } = activeCoupon
    ? calculateCouponAmounts(activeCoupon, subtotal)
    : { discountAmount: 0, commissionAmount: 0 };

  const discountedSubtotal = Math.max(0, subtotal - discountAmount);
  const qualifiesFreeDelivery = discountedSubtotal >= settings.freeDeliveryThreshold;
  const deliveryFee = items.length === 0 || qualifiesFreeDelivery ? 0 : settings.deliveryFee;
  const total = discountedSubtotal + deliveryFee;
  const remainingForFree = Math.max(0, settings.freeDeliveryThreshold - discountedSubtotal);

  const handleApplyCoupon = async () => {
    setCouponError('');
    if (!couponInput.trim()) {
      setCouponError('Enter a coupon code first.');
      return;
    }
    setCheckingCoupon(true);
    try {
      const res = await validateCouponCode(couponInput, subtotal);
      if (!res.valid) {
        setAppliedCoupon(null);
        setCouponError(res.error);
      } else {
        setAppliedCoupon(res.coupon);
        setCouponInput(res.coupon.code);
      }
    } catch {
      setCouponError('Could not verify coupon right now. Please try again.');
    } finally {
      setCheckingCoupon(false);
    }
  };

  const handleRemoveCoupon = () => {
    setAppliedCoupon(null);
    setCouponInput('');
    setCouponError('');
  };

  const handlePlaceOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (items.length === 0) {
      setError('Your order bag is empty.');
      return;
    }
    if (customerName.trim().length < 2) {
      setError('Please enter your full name.');
      return;
    }
    if (!isValidPakistanPhone(phone)) {
      setError('Please enter a valid Pakistani mobile number (e.g., 0300-1234567).');
      return;
    }
    const finalCity = city === 'Other City' ? customCity.trim() : city;
    if (!finalCity) {
      setError('Please specify your city.');
      return;
    }
    if (address.trim().length < 8) {
      setError('Please enter your complete street/house delivery address.');
      return;
    }

    setSubmitting(true);
    try {
      const order = await createOrder({
        customerName,
        phone,
        city: finalCity,
        address,
        deliveryNote,
        items,
        subtotal,
        discountAmount: discountAmount > 0 ? discountAmount : undefined,
        couponCode: activeCoupon?.code,
        promoterName: activeCoupon?.promoterName,
        promoterPhone: activeCoupon?.promoterPhone,
        commissionAmount: commissionAmount > 0 ? commissionAmount : undefined,
        deliveryFee,
        total,
      });
      setConfirmedOrder(order);
      setAppliedCoupon(null);
      setCouponInput('');
      setStep('success');
      onOrderPlaced(order, isQuickOrder);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not place order. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleCopyOrderId = () => {
    if (!confirmedOrder) return;
    navigator.clipboard?.writeText(confirmedOrder.orderNumber);
    setCopiedId(true);
    setTimeout(() => setCopiedId(false), 1800);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-[#2e2e2e]/50 backdrop-blur-sm"
      onClick={onClose}
    >
      <aside
        onClick={(e) => e.stopPropagation()}
        className="flex h-[100dvh] w-full max-w-lg flex-col bg-[#f6f4f0] shadow-2xl"
      >
        {/* Drawer Header */}
        <div className="flex items-center justify-between border-b border-[#dedcd6] px-6 py-5">
          <div className="flex items-center gap-3">
            {step === 'checkout' && !isQuickOrder && (
              <button
                type="button"
                onClick={() => setStep('bag')}
                className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border border-[#dedcd6] text-[#2e2e2e] hover:bg-[#dedcd6]"
                aria-label="Back to bag"
              >
                <ArrowLeft className="h-4 w-4" />
              </button>
            )}
            <div>
              <h2 className="font-editorial text-2xl font-medium text-[#2e2e2e]">
                {step === 'bag' && 'Your Crockery Bag'}
                {step === 'checkout' && (isQuickOrder ? 'Quick COD Order' : 'Cash on Delivery Checkout')}
                {step === 'success' && 'Order Confirmed'}
              </h2>
              {step !== 'success' && (
                <p className="text-xs text-[#62605b]">
                  {items.reduce((s, i) => s + i.quantity, 0)} item(s) · Pay in cash on delivery
                </p>
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close drawer"
            className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border border-[#dedcd6] text-[#2e2e2e] transition hover:bg-[#2e2e2e] hover:text-[#f6f4f0]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Drawer Body */}
        <div className="flex-1 overflow-y-auto px-6 py-5">
          {/* ===== BAG VIEW ===== */}
          {step === 'bag' && (
            <>
              {items.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-20 text-center">
                  <div className="flex h-16 w-16 items-center justify-center rounded-full bg-[#efede7] text-[#62605b]">
                    <ShoppingBag className="h-7 w-7" />
                  </div>
                  <h3 className="mt-4 font-editorial text-2xl text-[#2e2e2e]">
                    Your bag is currently empty
                  </h3>
                  <p className="mt-2 max-w-xs text-sm text-[#62605b]">
                    Explore our handcrafted ceramic cups, plates, and bowls—delivered safely across Pakistan.
                  </p>
                  <button
                    type="button"
                    onClick={onClose}
                    className="mt-6 cursor-pointer rounded-full bg-[#345837] px-6 py-3 text-sm font-medium text-[#f6f4f0] hover:bg-[#2a472c]"
                  >
                    Browse Crockery
                  </button>
                </div>
              ) : (
                <div className="space-y-4">
                  {/* Free Delivery Progress */}
                  <div className="rounded-2xl border border-[#dedcd6] bg-[#efede7]/70 p-4">
                    <div className="flex items-center justify-between text-xs font-medium">
                      {qualifiesFreeDelivery ? (
                        <span className="text-[#345837]">
                          You unlocked Free Nationwide Delivery!
                        </span>
                      ) : (
                        <span className="text-[#2e2e2e]">
                          Add <strong className="text-[#345837]">{formatPKR(remainingForFree)}</strong> more for Free Delivery
                        </span>
                      )}
                      <span className="text-[#62605b]">
                        {Math.min(100, Math.round((subtotal / settings.freeDeliveryThreshold) * 100))}%
                      </span>
                    </div>
                    <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-[#dedcd6]">
                      <div
                        className="h-full rounded-full bg-[#3a8241] transition-all duration-500"
                        style={{
                          width: `${Math.min(100, (subtotal / settings.freeDeliveryThreshold) * 100)}%`,
                        }}
                      />
                    </div>
                  </div>

                  {/* Bag items */}
                  {items.map((item, idx) => (
                    <div
                      key={`${item.productId}-${item.colorName ?? 'std'}`}
                      className="flex gap-4 rounded-2xl border border-[#dedcd6] bg-[#f6f4f0] p-3.5"
                    >
                      <img
                        src={item.image}
                        alt={item.name}
                        className="h-20 w-20 shrink-0 rounded-xl bg-[#efede7] object-contain"
                      />
                      <div className="flex flex-1 flex-col justify-between">
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <h4 className="font-editorial text-lg leading-snug font-medium text-[#2e2e2e]">
                              {item.name}
                            </h4>
                            {item.colorName && (
                              <div className="mt-1 inline-flex items-center gap-1.5 text-xs text-[#62605b]">
                                {item.colorHex && (
                                  <span
                                    className="h-3 w-3 rounded-full border border-black/15"
                                    style={{ backgroundColor: item.colorHex }}
                                  />
                                )}
                                {item.colorName}
                              </div>
                            )}
                          </div>
                          <button
                            type="button"
                            onClick={() => onRemoveItem(idx)}
                            aria-label="Remove item"
                            className="cursor-pointer p-1 text-[#62605b] hover:text-[#8a322d]"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>

                        <div className="mt-3 flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => onUpdateQty(idx, -1)}
                              className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-full border border-[#dedcd6] text-[#2e2e2e] hover:border-[#2e2e2e]"
                            >
                              <Minus className="h-3 w-3" />
                            </button>
                            <span className="w-5 text-center text-xs font-semibold">
                              {item.quantity}
                            </span>
                            <button
                              type="button"
                              onClick={() => onUpdateQty(idx, 1)}
                              className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-full border border-[#dedcd6] text-[#2e2e2e] hover:border-[#2e2e2e]"
                            >
                              <Plus className="h-3 w-3" />
                            </button>
                          </div>
                          <span className="text-sm font-semibold text-[#2e2e2e]">
                            {formatPKR(item.price * item.quantity)}
                          </span>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </>
          )}

          {/* ===== 1-STEP COD CHECKOUT FORM ===== */}
          {step === 'checkout' && (
            <form id="cod-checkout-form" onSubmit={handlePlaceOrder} className="space-y-5">
              {/* Compact Order Items Preview */}
              <div className="rounded-2xl border border-[#dedcd6] bg-[#efede7]/70 p-4">
                <div className="mb-3 flex items-center justify-between">
                  <span className="text-[11px] font-semibold tracking-[0.12em] text-[#62605b] uppercase">
                    Order Summary
                  </span>
                  <span className="text-xs font-semibold text-[#345837]">
                    {items.reduce((s, i) => s + i.quantity, 0)} piece(s)
                  </span>
                </div>

                <div className="space-y-2.5">
                  {items.map((item, idx) => (
                    <div
                      key={`${item.productId}-${item.colorName ?? idx}`}
                      className="flex items-center gap-3"
                    >
                      <img
                        src={item.image}
                        alt={item.name}
                        className="h-12 w-12 shrink-0 rounded-lg bg-[#efede7] object-contain"
                      />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium text-[#2e2e2e]">{item.name}</p>
                        <p className="text-xs text-[#62605b]">
                          {item.colorName ? `${item.colorName} · ` : ''}
                          {formatPKR(item.price)} each
                        </p>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => onUpdateQty(idx, -1)}
                          className="flex h-6 w-6 cursor-pointer items-center justify-center rounded-full border border-[#dedcd6] bg-[#f6f4f0] text-[#2e2e2e]"
                        >
                          <Minus className="h-3 w-3" />
                        </button>
                        <span className="w-5 text-center text-xs font-semibold">{item.quantity}</span>
                        <button
                          type="button"
                          onClick={() => onUpdateQty(idx, 1)}
                          className="flex h-6 w-6 cursor-pointer items-center justify-center rounded-full border border-[#dedcd6] bg-[#f6f4f0] text-[#2e2e2e]"
                        >
                          <Plus className="h-3 w-3" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>

                {/* Coupon Code Box */}
                <div className="mt-4 border-t border-[#dedcd6] pt-3.5">
                  {activeCoupon ? (
                    <div className="flex items-center justify-between gap-2 rounded-xl border border-[#3a8241]/35 bg-[#e8f2ea] px-3.5 py-2.5 text-xs">
                      <div className="flex items-center gap-2 text-[#345837]">
                        <Tag className="h-3.5 w-3.5 shrink-0" />
                        <span>
                          <strong className="font-mono">{activeCoupon.code}</strong> applied · You
                          save <strong>{formatPKR(discountAmount)}</strong>
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={handleRemoveCoupon}
                        className="cursor-pointer rounded-full p-1 text-[#345837] hover:bg-[#345837]/10"
                        aria-label="Remove coupon"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ) : (
                    <div>
                      <div className="flex gap-2">
                        <div className="relative flex-1">
                          <Tag className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-[#62605b]" />
                          <input
                            type="text"
                            value={couponInput}
                            onChange={(e) => {
                              setCouponInput(e.target.value.toUpperCase());
                              setCouponError('');
                            }}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') {
                                e.preventDefault();
                                handleApplyCoupon();
                              }
                            }}
                            placeholder="Coupon / Promo Code"
                            className="w-full rounded-xl border border-[#dedcd6] bg-white py-2 pr-3 pl-9 font-mono text-base uppercase text-[#2e2e2e] outline-none focus:border-[#345837] sm:text-xs"
                          />
                        </div>
                        <button
                          type="button"
                          disabled={checkingCoupon}
                          onClick={handleApplyCoupon}
                          className="shrink-0 cursor-pointer rounded-xl bg-[#2e2e2e] px-4 py-2 text-xs font-semibold text-[#f6f4f0] transition hover:bg-[#345837] disabled:opacity-50"
                        >
                          {checkingCoupon ? '...' : 'Apply'}
                        </button>
                      </div>
                      {appliedCoupon && !couponMeetsMin && (
                        <p className="mt-1.5 text-[11px] font-medium text-[#876424]">
                          Add {formatPKR((appliedCoupon.minOrderAmount ?? 0) - subtotal)} more to
                          keep {appliedCoupon.code} active.
                        </p>
                      )}
                      {couponError && (
                        <p className="mt-1.5 text-[11px] font-medium text-[#8a322d]">
                          {couponError}
                        </p>
                      )}
                    </div>
                  )}
                </div>

                <div className="mt-3.5 space-y-1.5 border-t border-[#dedcd6] pt-3 text-xs">
                  <div className="flex justify-between text-[#62605b]">
                    <span>Subtotal</span>
                    <span>{formatPKR(subtotal)}</span>
                  </div>
                  {discountAmount > 0 && activeCoupon && (
                    <div className="flex justify-between font-medium text-[#3a8241]">
                      <span>Coupon ({activeCoupon.code})</span>
                      <span>−{formatPKR(discountAmount)}</span>
                    </div>
                  )}
                  <div className="flex justify-between text-[#62605b]">
                    <span>Delivery</span>
                    <span className={deliveryFee === 0 ? 'font-semibold text-[#3a8241]' : ''}>
                      {deliveryFee === 0 ? 'FREE' : formatPKR(deliveryFee)}
                    </span>
                  </div>
                  <div className="flex justify-between pt-1.5 text-sm font-semibold text-[#2e2e2e]">
                    <span>Total Payable on Delivery</span>
                    <span>{formatPKR(total)}</span>
                  </div>
                </div>
              </div>

              {/* COD Payment Method Locked Pill */}
              <div className="flex items-start gap-3 rounded-2xl border border-[#3a8241]/35 bg-[#e8f2ea]/65 p-4">
                <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#345837] text-[#f6f4f0]">
                  <Banknote className="h-4 w-4" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-semibold text-[#2e2e2e]">
                      Cash on Delivery (COD Only)
                    </span>
                    <span className="rounded-full bg-[#3a8241] px-2 py-0.5 text-[10px] font-semibold text-white uppercase">
                      Active
                    </span>
                  </div>
                  <p className="mt-1 text-xs leading-relaxed text-[#49574b]">
                    {settings.codNote}
                  </p>
                </div>
              </div>

              {/* Customer Shipping Fields (16px on mobile prevents iOS Safari auto-zoom) */}
              <div className="space-y-4">
                <div>
                  <label className="mb-1.5 block text-xs font-semibold tracking-[0.08em] text-[#2e2e2e] uppercase">
                    Full Name *
                  </label>
                  <input
                    type="text"
                    required
                    autoComplete="name"
                    enterKeyHint="next"
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    placeholder="e.g., Ayesha Khan"
                    className="w-full rounded-xl border border-[#dedcd6] bg-white px-4 py-3 text-base text-[#2e2e2e] outline-none transition focus:border-[#345837] sm:text-sm"
                  />
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-semibold tracking-[0.08em] text-[#2e2e2e] uppercase">
                    Mobile / WhatsApp Number *
                  </label>
                  <input
                    type="tel"
                    inputMode="tel"
                    autoComplete="tel"
                    enterKeyHint="next"
                    required
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="0300-1234567"
                    className="w-full rounded-xl border border-[#dedcd6] bg-white px-4 py-3 text-base text-[#2e2e2e] outline-none transition focus:border-[#345837] sm:text-sm"
                  />
                  <p className="mt-1 text-[11px] text-[#62605b]">
                    Used for quick order confirmation & courier delivery call.
                  </p>
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-semibold tracking-[0.08em] text-[#2e2e2e] uppercase">
                    City *
                  </label>
                  <select
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    className="w-full rounded-xl border border-[#dedcd6] bg-white px-4 py-3 text-base text-[#2e2e2e] outline-none transition focus:border-[#345837] sm:text-sm"
                  >
                    {PAKISTAN_CITIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>

                {city === 'Other City' && (
                  <div>
                    <label className="mb-1.5 block text-xs font-semibold tracking-[0.08em] text-[#2e2e2e] uppercase">
                      Enter Your City Name *
                    </label>
                    <input
                      type="text"
                      required
                      value={customCity}
                      onChange={(e) => setCustomCity(e.target.value)}
                      placeholder="City / Town name"
                      className="w-full rounded-xl border border-[#dedcd6] bg-white px-4 py-3 text-base text-[#2e2e2e] outline-none transition focus:border-[#345837] sm:text-sm"
                    />
                  </div>
                )}

                <div>
                  <label className="mb-1.5 block text-xs font-semibold tracking-[0.08em] text-[#2e2e2e] uppercase">
                    Complete Delivery Address *
                  </label>
                  <textarea
                    required
                    rows={3}
                    autoComplete="street-address"
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    placeholder="House / Flat #, Street, Sector / Block, Nearest Landmark"
                    className="w-full resize-none rounded-xl border border-[#dedcd6] bg-white px-4 py-3 text-base text-[#2e2e2e] outline-none transition focus:border-[#345837] sm:text-sm"
                  />
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-semibold tracking-[0.08em] text-[#62605b] uppercase">
                    Delivery Note (Optional)
                  </label>
                  <input
                    type="text"
                    value={deliveryNote}
                    onChange={(e) => setDeliveryNote(e.target.value)}
                    placeholder="e.g., Gift wrapping, call before delivery"
                    className="w-full rounded-xl border border-[#dedcd6] bg-white px-4 py-3 text-base text-[#2e2e2e] outline-none transition focus:border-[#345837] sm:text-sm"
                  />
                </div>
              </div>

              {error && (
                <div className="rounded-xl border border-[#b8463f]/30 bg-[#f5e7e6] px-4 py-3 text-xs font-medium text-[#8a322d]">
                  {error}
                </div>
              )}
            </form>
          )}

          {/* ===== ORDER CONFIRMATION VIEW ===== */}
          {step === 'success' && confirmedOrder && (
            <div className="animate-fade-up py-4 text-center">
              <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-[#e2f5e6] text-[#3a8241]">
                <CheckCircle2 className="h-9 w-9" />
              </div>

              <h3 className="mt-4 font-editorial text-3xl font-medium text-[#2e2e2e]">
                Thank you, {confirmedOrder.customerName}!
              </h3>
              <p className="mt-2 text-sm text-[#62605b]">
                Your Cash on Delivery order has been received. Save your order ID to track delivery status anytime.
              </p>

              {/* Order Number Badge */}
              <div className="mt-6 flex items-center justify-between rounded-2xl border border-[#dedcd6] bg-white px-5 py-4">
                <div className="text-left">
                  <span className="text-[10px] font-semibold tracking-[0.14em] text-[#62605b] uppercase">
                    Order Number
                  </span>
                  <div className="mt-0.5 font-mono text-lg font-bold text-[#2e2e2e]">
                    {confirmedOrder.orderNumber}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handleCopyOrderId}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-[#dedcd6] bg-[#f6f4f0] px-3.5 py-2 text-xs font-medium text-[#2e2e2e] hover:border-[#345837]"
                >
                  <Copy className="h-3.5 w-3.5" />
                  {copiedId ? 'Copied!' : 'Copy'}
                </button>
              </div>

              {/* Order Breakdown */}
              <div className="mt-4 rounded-2xl border border-[#dedcd6] bg-[#efede7]/70 p-4 text-left text-xs">
                <div className="space-y-2">
                  {confirmedOrder.items.map((item, i) => (
                    <div key={i} className="flex justify-between gap-2 text-[#2e2e2e]">
                      <span>
                        {item.name}
                        {item.colorName ? ` (${item.colorName})` : ''} × {item.quantity}
                      </span>
                      <span className="font-medium">{formatPKR(item.price * item.quantity)}</span>
                    </div>
                  ))}
                </div>
                <div className="mt-3 space-y-1 border-t border-[#dedcd6] pt-3">
                  {confirmedOrder.couponCode && confirmedOrder.discountAmount ? (
                    <div className="flex justify-between font-medium text-[#3a8241]">
                      <span>Coupon ({confirmedOrder.couponCode})</span>
                      <span>−{formatPKR(confirmedOrder.discountAmount)}</span>
                    </div>
                  ) : null}
                  <div className="flex justify-between text-[#62605b]">
                    <span>Deliver to</span>
                    <span className="text-right font-medium text-[#2e2e2e]">
                      {confirmedOrder.city}
                    </span>
                  </div>
                  <div className="flex justify-between text-sm font-semibold text-[#2e2e2e]">
                    <span>Payable on Delivery (COD)</span>
                    <span className="text-[#345837]">{formatPKR(confirmedOrder.total)}</span>
                  </div>
                </div>
              </div>

              {/* WhatsApp Fast-Track Confirmation */}
              <div className="mt-6 space-y-3">
                <a
                  href={buildWhatsAppOrderLink(confirmedOrder, settings)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex w-full items-center justify-center gap-2 rounded-full bg-[#3a8241] px-6 py-3.5 text-sm font-medium text-white transition hover:bg-[#345837]"
                >
                  <MessageCircle className="h-4 w-4" />
                  Fast-Track Confirmation on WhatsApp
                </a>
                <button
                  type="button"
                  onClick={onClose}
                  className="w-full cursor-pointer rounded-full border border-[#2e2e2e]/20 px-6 py-3 text-sm font-medium text-[#2e2e2e] hover:bg-[#dedcd6]/60"
                >
                  Continue Shopping
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Drawer Sticky Footer with Safe-Area Inset */}
        {step === 'bag' && items.length > 0 && (
          <div className="border-t border-[#dedcd6] bg-[#f6f4f0] px-5 pt-4 pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:px-6 sm:py-5">
            <div className="mb-4 space-y-1.5 text-sm">
              <div className="flex justify-between text-[#62605b]">
                <span>Subtotal</span>
                <span>{formatPKR(subtotal)}</span>
              </div>
              <div className="flex justify-between text-[#62605b]">
                <span>Delivery</span>
                <span className={deliveryFee === 0 ? 'font-semibold text-[#3a8241]' : ''}>
                  {deliveryFee === 0 ? 'FREE' : formatPKR(deliveryFee)}
                </span>
              </div>
              <div className="flex justify-between border-t border-[#dedcd6] pt-2 text-base font-semibold text-[#2e2e2e]">
                <span>Total (Cash on Delivery)</span>
                <span>{formatPKR(total)}</span>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setStep('checkout')}
              className="min-h-[48px] w-full cursor-pointer rounded-full bg-[#345837] px-6 py-3.5 text-sm font-medium text-[#f6f4f0] transition hover:bg-[#2a472c]"
            >
              Proceed to COD Checkout · {formatPKR(total)}
            </button>
          </div>
        )}

        {step === 'checkout' && (
          <div className="border-t border-[#dedcd6] bg-[#f6f4f0] px-5 pt-4 pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:px-6 sm:py-5">
            <button
              type="submit"
              form="cod-checkout-form"
              disabled={submitting || items.length === 0}
              className="flex min-h-[50px] w-full cursor-pointer items-center justify-center gap-2 rounded-full bg-[#345837] px-6 py-3.5 text-sm font-semibold text-[#f6f4f0] transition hover:bg-[#2a472c] disabled:cursor-not-allowed disabled:opacity-50"
            >
              <ShieldCheck className="h-4 w-4 text-[#9fe0a6]" />
              {submitting ? 'Placing COD Order...' : `Confirm COD Order · ${formatPKR(total)}`}
            </button>
          </div>
        )}
      </aside>
    </div>
  );
};
