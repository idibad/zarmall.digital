import React, { useEffect } from 'react';
import {
  ArrowLeft,
  Banknote,
  Camera,
  CheckCircle2,
  Lock,
  MessageCircle,
  Package,
  RefreshCw,
  ShieldCheck,
  ShoppingBag,
  Truck,
} from 'lucide-react';
import { StoreSettings } from '../types';
import { BrandLogo } from '../components/BrandLogo';
import { formatPKR, toWhatsAppNumber } from '../lib/format';
import { applyPageSeo, SITE_URL } from '../lib/seo';

export type PolicySection = 'returns' | 'shipping' | 'privacy';

interface PoliciesPageProps {
  settings: StoreSettings;
  bagCount: number;
  initialSection?: PolicySection;
  onBack: () => void;
  onOpenBag: () => void;
  onOpenTrack: () => void;
}

export const PoliciesPage: React.FC<PoliciesPageProps> = ({
  settings,
  bagCount,
  initialSection,
  onBack,
  onOpenBag,
  onOpenTrack,
}) => {
  useEffect(() => {
    const cleanup = applyPageSeo({
      title: 'Return, Exchange & Breakage Policy — ZARMALL Pakistan',
      description:
        'Read ZARMALL’s Return, Exchange, Broken Item Replacement, Shipping & Cash on Delivery policies for imported crockery across Pakistan.',
      url: `${SITE_URL}/#/policies`,
      type: 'article',
      jsonLdId: 'zarmall-policies-jsonld',
      jsonLd: {
        '@context': 'https://schema.org',
        '@type': 'FAQPage',
        mainEntity: [
          {
            '@type': 'Question',
            name: 'What happens if a cup or plate arrives broken in transit?',
            acceptedAnswer: {
              '@type': 'Answer',
              text: 'Message us on WhatsApp (+92 341 8126442) within 24 hours of delivery with a clear photo or unboxing clip and your Order Number. Once verified, we log a 100% free replacement under your phone number and pack it inside your next ZARMALL order at no extra cost.',
            },
          },
          {
            '@type': 'Question',
            name: 'Why is a broken item replacement sent with my next order instead of separately?',
            acceptedAnswer: {
              '@type': 'Answer',
              text: 'Fragile courier shipping and protective box packaging across Pakistan cost nearly the same as an individual cup or plate. Sending your free replacement together with your next order keeps our everyday crockery prices fair and prevents charging customers extra delivery fees.',
            },
          },
          {
            '@type': 'Question',
            name: 'How much is Cash on Delivery shipping across Pakistan?',
            acceptedAnswer: {
              '@type': 'Answer',
              text: `Delivery is a flat ${formatPKR(settings.deliveryFee)} across Pakistan, and FREE on orders above ${formatPKR(settings.freeDeliveryThreshold)}. Zero advance payment is required.`,
            },
          },
        ],
      },
    });
    return cleanup;
  }, [settings.deliveryFee, settings.freeDeliveryThreshold]);

  useEffect(() => {
    if (!initialSection) {
      window.scrollTo({ top: 0 });
      return;
    }
    const target = document.getElementById(`policy-${initialSection}`);
    if (target) {
      setTimeout(() => {
        target.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 60);
    }
  }, [initialSection]);

  const scrollToSection = (id: PolicySection) => {
    const el = document.getElementById(`policy-${id}`);
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const whatsappClaimUrl = `https://wa.me/${toWhatsAppNumber(
    settings.whatsappNumber
  )}?text=${encodeURIComponent(
    'Assalam-o-Alaikum ZARMALL! I would like to report a transit-damaged item / ask about an exchange.\nOrder Number: ZRM-'
  )}`;

  return (
    <div className="min-h-screen overflow-x-clip bg-[#f6f4f0] text-[#2e2e2e]">
      {/* Sticky Frosted-Glass Navbar */}
      <header className="glass-navbar sticky top-0 z-40">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-2 px-3.5 py-2.5 sm:gap-3 sm:px-6 sm:py-4 lg:px-8">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex min-h-[36px] cursor-pointer items-center gap-1.5 rounded-full border border-white/70 bg-white/60 px-3 py-1.5 text-xs font-medium text-[#2e2e2e] transition hover:border-[#345837] hover:bg-white/85"
          >
            <ArrowLeft className="h-3.5 w-3.5 text-[#345837]" />
            <span>Back to Shop</span>
          </button>

          <button
            type="button"
            onClick={onBack}
            className="cursor-pointer"
            aria-label="ZARMALL Home"
          >
            <BrandLogo variant="dark" className="h-[19px] w-auto sm:h-6" />
          </button>

          <div className="flex items-center gap-1.5 sm:gap-2.5">
            <button
              type="button"
              onClick={onOpenTrack}
              className="inline-flex min-h-[36px] cursor-pointer items-center gap-1.5 rounded-full border border-white/70 bg-white/55 px-2.5 py-1.5 text-[11px] font-medium text-[#2e2e2e] transition hover:border-[#345837] sm:px-3.5 sm:text-xs"
            >
              <Package className="h-3.5 w-3.5 text-[#345837]" />
              <span className="hidden sm:inline">Track Order</span>
              <span className="sm:hidden">Track</span>
            </button>

            <button
              type="button"
              onClick={onOpenBag}
              className="relative inline-flex min-h-[36px] cursor-pointer items-center gap-1.5 rounded-full bg-[#345837] px-3.5 py-1.5 text-[11px] font-semibold text-[#f6f4f0] shadow-sm transition hover:bg-[#2a472c] sm:px-4 sm:text-xs"
            >
              <ShoppingBag className="h-3.5 w-3.5" />
              <span>Bag</span>
              {bagCount > 0 && (
                <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-[#40ad4b] px-1.5 text-[10px] font-bold text-white">
                  {bagCount}
                </span>
              )}
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-4xl px-4 py-8 sm:px-6 sm:py-12">
        {/* Editorial Header */}
        <div className="border-b border-[#dedcd6] pb-6 sm:pb-8">
          <span className="inline-flex items-center gap-2 text-[11px] font-semibold tracking-[0.15em] text-[#345837] uppercase">
            <ShieldCheck className="h-3.5 w-3.5" />
            Store Policies &amp; Care
          </span>
          <h1 className="mt-2 font-editorial text-4xl leading-tight font-medium text-[#2e2e2e] sm:text-5xl">
            Return, Exchange &amp; Delivery Policies
          </h1>
          <p className="mt-3 max-w-2xl text-sm leading-relaxed text-[#62605b]">
            Clear, honest policies designed specifically for fragile imported porcelain and fine
            bone china delivered across Pakistan.
          </p>

          {/* Quick Jump Pills */}
          <div className="mt-5 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => scrollToSection('returns')}
              className="cursor-pointer rounded-full bg-[#345837] px-4 py-2 text-xs font-semibold text-[#f6f4f0] transition hover:bg-[#2a472c]"
            >
              Return &amp; Broken Item Policy
            </button>
            <button
              type="button"
              onClick={() => scrollToSection('shipping')}
              className="cursor-pointer rounded-full border border-[#dedcd6] bg-white px-4 py-2 text-xs font-medium text-[#2e2e2e] transition hover:border-[#345837]"
            >
              Shipping &amp; COD
            </button>
            <button
              type="button"
              onClick={() => scrollToSection('privacy')}
              className="cursor-pointer rounded-full border border-[#dedcd6] bg-white px-4 py-2 text-xs font-medium text-[#2e2e2e] transition hover:border-[#345837]"
            >
              Privacy Policy
            </button>
          </div>
        </div>

        <div className="mt-8 space-y-6 sm:space-y-8">
          {/* SECTION 1: RETURN, EXCHANGE & BROKEN ITEM REPLACEMENT */}
          <section
            id="policy-returns"
            className="scroll-mt-24 rounded-[26px] border border-[#dedcd6] bg-white p-5 sm:rounded-[30px] sm:p-8"
          >
            <div className="flex items-center gap-2.5 text-[#345837]">
              <RefreshCw className="h-5 w-5" />
              <span className="text-[11px] font-semibold tracking-[0.14em] uppercase">
                Return, Exchange &amp; Breakage Coverage
              </span>
            </div>
            <h2 className="mt-2 font-editorial text-3xl font-medium text-[#2e2e2e]">
              Broken or Damaged Items in Transit
            </h2>
            <p className="mt-2.5 text-sm leading-relaxed text-[#4f4d48]">
              Every cup, mug, and plate is inspected by hand and packed in multi-layer bubble wrap
              inside double-walled corrugated cartons. However, because porcelain and bone china are
              delicate during nationwide courier transit, occasional breakage can still happen.
            </p>

            {/* Highlighted Free Replacement in Next Order Box */}
            <div className="mt-5 rounded-2xl border border-[#3a8241]/30 bg-[#e8f2ea]/75 p-4 sm:p-5">
              <div className="flex items-start gap-3">
                <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-[#345837]" />
                <div className="space-y-2 text-sm text-[#2e2e2e]">
                  <p className="font-semibold text-[#345837]">
                    100% Free Replacement — Included With Your Next Order
                  </p>
                  <p className="text-xs leading-relaxed text-[#3c4a3e] sm:text-sm">
                    If any individual piece arrives cracked, chipped, or broken, we replace it{' '}
                    <strong>completely free of charge</strong> and pack your replacement item(s)
                    together inside your next ZARMALL order.
                  </p>
                </div>
              </div>

              <div className="mt-4 rounded-xl border border-[#345837]/15 bg-white/85 p-3.5 text-xs leading-relaxed text-[#4f4d48]">
                <strong className="text-[#2e2e2e]">
                  Why do we include broken-item replacements with your next order?
                </strong>{' '}
                Shipping a single fragile ceramic cup or plate on its own across Pakistan requires
                dedicated fragile-box packaging and courier fees ({formatPKR(settings.deliveryFee)}+
                per parcel) — which costs nearly the same as the individual piece itself. Bundling
                your free replacement with your next order lets us keep our everyday crockery prices
                fair for all customers without charging you an extra delivery fee.
              </div>
            </div>

            {/* 3-Step Claim Process */}
            <div className="mt-6">
              <h3 className="text-xs font-semibold tracking-[0.12em] text-[#62605b] uppercase">
                How to Claim Your Free Replacement
              </h3>
              <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div className="rounded-2xl bg-[#f6f4f0] p-4">
                  <div className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-[#345837] text-xs font-bold text-white">
                    1
                  </div>
                  <div className="mt-2.5 flex items-center gap-1.5 text-xs font-semibold text-[#2e2e2e]">
                    <Camera className="h-3.5 w-3.5 text-[#345837]" />
                    Photo Within 24 Hours
                  </div>
                  <p className="mt-1 text-xs leading-relaxed text-[#62605b]">
                    Inspect your parcel upon delivery and capture a clear photo or short unboxing
                    clip of the broken piece(s).
                  </p>
                </div>

                <div className="rounded-2xl bg-[#f6f4f0] p-4">
                  <div className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-[#345837] text-xs font-bold text-white">
                    2
                  </div>
                  <div className="mt-2.5 flex items-center gap-1.5 text-xs font-semibold text-[#2e2e2e]">
                    <MessageCircle className="h-3.5 w-3.5 text-[#345837]" />
                    Send on WhatsApp
                  </div>
                  <p className="mt-1 text-xs leading-relaxed text-[#62605b]">
                    Share the photo and your Order Number (e.g.{' '}
                    <span className="font-mono font-semibold text-[#2e2e2e]">ZRM-2026-XXXX</span>)
                    at +92 341 8126442.
                  </p>
                </div>

                <div className="rounded-2xl bg-[#f6f4f0] p-4">
                  <div className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-[#345837] text-xs font-bold text-white">
                    3
                  </div>
                  <div className="mt-2.5 flex items-center gap-1.5 text-xs font-semibold text-[#2e2e2e]">
                    <Package className="h-3.5 w-3.5 text-[#345837]" />
                    Packed Free Next Order
                  </div>
                  <p className="mt-1 text-xs leading-relaxed text-[#62605b]">
                    We log the verified replacement against your phone number and pack it free of
                    charge with your next order (no expiry).
                  </p>
                </div>
              </div>
            </div>

            {/* General Exchanges & Wrong Items */}
            <div className="mt-6 space-y-3 border-t border-[#dedcd6] pt-6 text-xs leading-relaxed text-[#4f4d48] sm:text-sm">
              <h3 className="font-editorial text-2xl font-medium text-[#2e2e2e]">
                Exchanges &amp; Wrong Item Received
              </h3>
              <ul className="space-y-2.5">
                <li className="flex items-start gap-2.5">
                  <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[#345837]" />
                  <span>
                    <strong className="text-[#2e2e2e]">Wrong item or color sent:</strong> Report on
                    WhatsApp within 24 hours of delivery with a photo of the parcel — we will
                    arrange the correct item exchange at zero extra cost to you.
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[#345837]" />
                  <span>
                    <strong className="text-[#2e2e2e]">7-Day Unused Exchange:</strong> Unused,
                    unwashed sets in original undamaged box packaging may be exchanged within{' '}
                    <strong>7 days of delivery</strong>. For change-of-mind exchanges, two-way
                    courier shipping charges are borne by the customer.
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[#345837]" />
                  <span>
                    <strong className="text-[#2e2e2e]">Entire set severely damaged:</strong> In the
                    rare case that an entire box arrives completely shattered, contact us
                    immediately on WhatsApp so our team can resolve your order on priority.
                  </span>
                </li>
              </ul>

              <div className="pt-2">
                <a
                  href={whatsappClaimUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-[#345837] px-5 py-2.5 text-xs font-semibold text-[#f6f4f0] transition hover:bg-[#2a472c]"
                >
                  <MessageCircle className="h-4 w-4 text-[#9fe0a6]" />
                  Report Damage or Request Exchange on WhatsApp
                </a>
              </div>
            </div>
          </section>

          {/* SECTION 2: SHIPPING & CASH ON DELIVERY */}
          <section
            id="policy-shipping"
            className="scroll-mt-24 rounded-[26px] border border-[#dedcd6] bg-white p-5 sm:rounded-[30px] sm:p-8"
          >
            <div className="flex items-center gap-2.5 text-[#345837]">
              <Truck className="h-5 w-5" />
              <span className="text-[11px] font-semibold tracking-[0.14em] uppercase">
                Delivery &amp; Payment
              </span>
            </div>
            <h2 className="mt-2 font-editorial text-3xl font-medium text-[#2e2e2e]">
              Shipping &amp; Cash on Delivery (COD)
            </h2>

            <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="rounded-2xl bg-[#f6f4f0] p-4">
                <Banknote className="h-4 w-4 text-[#345837]" />
                <div className="mt-2 text-xs font-semibold text-[#2e2e2e]">100% Cash on Delivery</div>
                <p className="mt-1 text-xs text-[#62605b]">
                  No advance payment needed. Pay in PKR cash directly to the rider at your doorstep.
                </p>
              </div>
              <div className="rounded-2xl bg-[#f6f4f0] p-4">
                <Truck className="h-4 w-4 text-[#345837]" />
                <div className="mt-2 text-xs font-semibold text-[#2e2e2e]">
                  Flat {formatPKR(settings.deliveryFee)} Delivery
                </div>
                <p className="mt-1 text-xs text-[#62605b]">
                  Nationwide flat shipping. Enjoy{' '}
                  <strong>Free Delivery above {formatPKR(settings.freeDeliveryThreshold)}</strong>.
                </p>
              </div>
              <div className="rounded-2xl bg-[#f6f4f0] p-4">
                <Package className="h-4 w-4 text-[#345837]" />
                <div className="mt-2 text-xs font-semibold text-[#2e2e2e]">2–4 Working Days</div>
                <p className="mt-1 text-xs text-[#62605b]">
                  Orders confirmed before 3 PM dispatch the same day across Lahore, Karachi,
                  Islamabad &amp; nationwide.
                </p>
              </div>
            </div>
          </section>

          {/* SECTION 3: PRIVACY */}
          <section
            id="policy-privacy"
            className="scroll-mt-24 rounded-[26px] border border-[#dedcd6] bg-white p-5 sm:rounded-[30px] sm:p-8"
          >
            <div className="flex items-center gap-2.5 text-[#345837]">
              <Lock className="h-5 w-5" />
              <span className="text-[11px] font-semibold tracking-[0.14em] uppercase">
                Customer Data &amp; Trust
              </span>
            </div>
            <h2 className="mt-2 font-editorial text-3xl font-medium text-[#2e2e2e]">
              Privacy Policy
            </h2>
            <p className="mt-2.5 text-sm leading-relaxed text-[#4f4d48]">
              We only collect the information needed to deliver your COD order safely: your name,
              phone number, city, and shipping address. Your phone number is also used to confirm
              orders on WhatsApp and track any free breakage-replacement credits for future orders.
              We never sell, rent, or share customer contact information with third-party marketers.
            </p>
            <p className="mt-3 text-xs text-[#62605b]">
              Questions? Contact us anytime at{' '}
              <a
                href={`mailto:${settings.supportEmail}`}
                className="font-medium text-[#345837] underline"
              >
                {settings.supportEmail}
              </a>{' '}
              or WhatsApp{' '}
              <a
                href={`https://wa.me/${toWhatsAppNumber(settings.whatsappNumber)}`}
                target="_blank"
                rel="noopener noreferrer"
                className="font-medium text-[#345837] underline"
              >
                +92 341 8126442
              </a>
              .
            </p>
          </section>
        </div>
      </main>
    </div>
  );
};
