import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Banknote,
  Check,
  ChevronLeft,
  ChevronRight,
  MessageCircle,
  Minus,
  Package,
  Plus,
  Share2,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Truck,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { ColorVariant, Product, StoreSettings } from '../types';
import { PolicySection } from './PoliciesPage';
import { BrandLogo } from '../components/BrandLogo';
import { formatPKR, toWhatsAppNumber } from '../lib/format';
import { applyPageSeo, SITE_URL } from '../lib/seo';

interface ProductPageProps {
  product: Product;
  allProducts: Product[];
  initialColor?: ColorVariant;
  settings: StoreSettings;
  bagCount: number;
  onBack: () => void;
  onSelectProduct: (product: Product, color?: ColorVariant) => void;
  onQuickOrder: (product: Product, color: ColorVariant | undefined, quantity: number) => void;
  onAddToBag: (product: Product, color: ColorVariant | undefined, quantity: number) => void;
  onOpenBag: () => void;
  onOpenTrack: () => void;
  onOpenPolicies: (section?: PolicySection) => void;
}

export const ProductPage: React.FC<ProductPageProps> = ({
  product,
  allProducts,
  initialColor,
  settings,
  bagCount,
  onBack,
  onSelectProduct,
  onQuickOrder,
  onAddToBag,
  onOpenBag,
  onOpenTrack,
  onOpenPolicies,
}) => {
  const defaultColor =
    initialColor ?? product.colors.find((c) => c.inStock) ?? product.colors[0];

  const [selectedColor, setSelectedColor] = useState<ColorVariant | undefined>(defaultColor);
  const [activeIndex, setActiveIndex] = useState(0);
  const [quantity, setQuantity] = useState(1);
  const [justAdded, setJustAdded] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [zoomOpen, setZoomOpen] = useState(false);
  const [deepZoom, setDeepZoom] = useState(false);
  const [panOrigin, setPanOrigin] = useState({ x: 50, y: 50 });

  const gallery = useMemo(() => {
    const urls = [
      ...(product.images && product.images.length > 0 ? product.images : [product.image]),
      ...product.colors.map((c) => c.image).filter((x): x is string => Boolean(x)),
    ];
    return Array.from(new Set(urls));
  }, [product]);

  useEffect(() => {
    const nextColor =
      initialColor ?? product.colors.find((c) => c.inStock) ?? product.colors[0];
    setSelectedColor(nextColor);
    const startImg = nextColor?.image || product.image;
    const idx = gallery.indexOf(startImg);
    setActiveIndex(idx >= 0 ? idx : 0);
    setQuantity(1);
    setJustAdded(false);
    setCopiedLink(false);
    setZoomOpen(false);
    setDeepZoom(false);
  }, [product.id, initialColor, gallery]);

  // Keyboard navigation & scroll lock for fullscreen zoom viewer
  useEffect(() => {
    if (!zoomOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setZoomOpen(false);
        setDeepZoom(false);
      } else if (e.key === 'ArrowRight' && gallery.length > 1) {
        setDeepZoom(false);
        setActiveIndex((prev) => (prev + 1) % gallery.length);
      } else if (e.key === 'ArrowLeft' && gallery.length > 1) {
        setDeepZoom(false);
        setActiveIndex((prev) => (prev - 1 + gallery.length) % gallery.length);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [zoomOpen, gallery.length]);

  // Dynamic per-product SEO meta tags (title, description, OG, Twitter) + Product & Breadcrumb JSON-LD
  useEffect(() => {
    const productUrl = `${SITE_URL}/#/product/${encodeURIComponent(product.id)}`;
    const primaryImgUrl = product.image.startsWith('http')
      ? product.image
      : `${SITE_URL}/${product.image.replace(/^\.\//, '')}`;
    const allImageUrls = gallery.map((img) =>
      img.startsWith('http') ? img : `${SITE_URL}/${img.replace(/^\.\//, '')}`
    );

    return applyPageSeo({
      title: `${product.name} (${formatPKR(product.price)}) — ZARMALL Pakistan`,
      description: `${product.name} — ${formatPKR(product.price)}. ${product.description} Cash on Delivery across Pakistan with safe protective packing.`,
      url: productUrl,
      image: primaryImgUrl,
      type: 'product',
      jsonLdId: 'zarmall-product-jsonld',
      jsonLd: {
        '@context': 'https://schema.org',
        '@graph': [
          {
            '@type': 'Product',
            name: product.name,
            sku: product.sku,
            category: product.category,
            material: product.material,
            description: product.description,
            image: allImageUrls.length > 0 ? allImageUrls : [primaryImgUrl],
            brand: { '@type': 'Brand', name: 'ZARMALL' },
            offers: {
              '@type': 'Offer',
              priceCurrency: 'PKR',
              price: product.price,
              itemCondition: 'https://schema.org/NewCondition',
              availability: product.inStock
                ? 'https://schema.org/InStock'
                : 'https://schema.org/OutOfStock',
              url: productUrl,
              shippingDetails: {
                '@type': 'OfferShippingDetails',
                shippingRate: {
                  '@type': 'MonetaryAmount',
                  value:
                    product.price >= settings.freeDeliveryThreshold ? 0 : settings.deliveryFee,
                  currency: 'PKR',
                },
                shippingDestination: {
                  '@type': 'DefinedRegion',
                  addressCountry: 'PK',
                },
              },
              hasMerchantReturnPolicy: {
                '@type': 'MerchantReturnPolicy',
                applicableCountry: 'PK',
                returnPolicyCategory: 'https://schema.org/MerchantReturnFiniteReturnWindow',
                merchantReturnDays: 7,
                merchantReturnLink: `${SITE_URL}/#/policies/returns`,
              },
            },
          },
          {
            '@type': 'BreadcrumbList',
            itemListElement: [
              { '@type': 'ListItem', position: 1, name: 'Home', item: `${SITE_URL}/` },
              {
                '@type': 'ListItem',
                position: 2,
                name: product.category.charAt(0).toUpperCase() + product.category.slice(1),
                item: `${SITE_URL}/#collection`,
              },
              { '@type': 'ListItem', position: 3, name: product.name, item: productUrl },
            ],
          },
        ],
      },
    });
  }, [product, gallery, settings.deliveryFee, settings.freeDeliveryThreshold]);

  const activeImage = gallery[activeIndex] || product.image;

  const relatedProducts = useMemo(() => {
    const sameCat = allProducts.filter(
      (p) => p.id !== product.id && p.category === product.category
    );
    const others = allProducts.filter(
      (p) => p.id !== product.id && p.category !== product.category
    );
    return [...sameCat, ...others].slice(0, 4);
  }, [allProducts, product]);

  const handleSelectColor = (color: ColorVariant) => {
    setSelectedColor(color);
    if (color.image) {
      const idx = gallery.indexOf(color.image);
      if (idx >= 0) setActiveIndex(idx);
    }
  };

  const handlePrevPhoto = () => {
    setDeepZoom(false);
    setActiveIndex((prev) => (prev - 1 + gallery.length) % gallery.length);
  };

  const handleNextPhoto = () => {
    setDeepZoom(false);
    setActiveIndex((prev) => (prev + 1) % gallery.length);
  };

  const openZoomViewer = () => {
    setDeepZoom(false);
    setPanOrigin({ x: 50, y: 50 });
    setZoomOpen(true);
  };

  const handleZoomMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!deepZoom) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const x = Math.max(0, Math.min(100, ((e.clientX - rect.left) / rect.width) * 100));
    const y = Math.max(0, Math.min(100, ((e.clientY - rect.top) / rect.height) * 100));
    setPanOrigin({ x, y });
  };

  const handleAdd = () => {
    if (!product.inStock) return;
    onAddToBag(product, selectedColor, quantity);
    setJustAdded(true);
    setTimeout(() => setJustAdded(false), 1400);
  };

  const handleShare = async () => {
    const url = window.location.href;
    if (navigator.share) {
      try {
        await navigator.share({
          title: `${product.name} — ZARMALL`,
          text: `${product.name} (${formatPKR(product.price)}) · Cash on Delivery`,
          url,
        });
        return;
      } catch {
        // Fallback to copy
      }
    }
    navigator.clipboard?.writeText(url);
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 1800);
  };

  const whatsappDirectUrl = `https://wa.me/${toWhatsAppNumber(
    settings.whatsappNumber
  )}?text=${encodeURIComponent(
    `Assalam o Alaikum ZARMALL! I'd like to inquire/order:\n*${product.name}*${
      selectedColor ? ` (${selectedColor.name})` : ''
    }\nQty: ${quantity} · ${formatPKR(product.price * quantity)}\nLink: ${window.location.href}`
  )}`;

  const discountPct =
    product.compareAtPrice && product.compareAtPrice > product.price
      ? Math.round(((product.compareAtPrice - product.price) / product.compareAtPrice) * 100)
      : 0;

  return (
    <div className="min-h-screen overflow-x-clip bg-[#f6f4f0] text-[#2e2e2e]">
      {/* Slim COD Announcement Strip */}
      <div className="bg-[#2e2e2e] px-3 py-2 text-center text-[11px] leading-snug font-medium tracking-[0.04em] text-[#dedcd6] sm:px-4 sm:py-2.5 sm:tracking-[0.11em] sm:uppercase">
        <p className="mx-auto flex max-w-7xl items-center justify-center gap-2 text-balance">
          <span className="hidden h-1.5 w-1.5 shrink-0 rotate-45 bg-[#40ad4b] sm:inline-block" />
          <span>{settings.announcementText}</span>
        </p>
      </div>

      {/* Consistent Frosted-Glass Sticky Navbar */}
      <header className="glass-navbar sticky top-0 z-40">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-2 px-3.5 py-2.5 sm:gap-3 sm:px-6 sm:py-4 lg:px-8">
          <div className="flex items-center gap-2.5 sm:gap-4">
            <button
              type="button"
              onClick={onBack}
              aria-label="Back to catalog"
              className="inline-flex min-h-[36px] cursor-pointer items-center gap-1.5 rounded-full border border-white/70 bg-white/55 px-3 py-1.5 text-xs font-medium text-[#2e2e2e] transition hover:border-[#345837] hover:bg-white/80"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Collection</span>
            </button>

            <a
              href="#/"
              onClick={(e) => {
                e.preventDefault();
                onBack();
              }}
              aria-label="ZARMALL Home"
            >
              <BrandLogo variant="dark" className="h-[20px] w-auto sm:h-7" />
            </a>
          </div>

          <div className="flex shrink-0 items-center gap-1.5 sm:gap-3">
            <button
              type="button"
              onClick={onOpenTrack}
              className="inline-flex min-h-[36px] cursor-pointer items-center gap-1.5 rounded-full border border-white/70 bg-white/55 px-2.5 py-1.5 text-[11px] font-medium text-[#2e2e2e] transition hover:border-[#345837] hover:bg-white/80 sm:min-h-[38px] sm:px-3.5 sm:py-2 sm:text-xs"
            >
              <Package className="h-3.5 w-3.5 text-[#345837]" />
              <span className="hidden sm:inline">Track Order</span>
              <span className="sm:hidden">Track</span>
            </button>

            <button
              type="button"
              onClick={onOpenBag}
              className="relative inline-flex min-h-[36px] cursor-pointer items-center gap-1.5 rounded-full bg-[#345837] px-3.5 py-1.5 text-[11px] font-semibold text-[#f6f4f0] shadow-sm transition hover:bg-[#2a472c] sm:min-h-[38px] sm:gap-2 sm:px-4 sm:py-2 sm:text-xs"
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

      {/* Main Product Details Content */}
      <main className="mx-auto max-w-7xl px-3.5 pt-4 pb-14 sm:px-6 sm:pt-8 sm:pb-16 lg:px-8">
        {/* Clean Breadcrumb + Share */}
        <div className="mb-4 flex items-center justify-between gap-3 sm:mb-6">
          <div className="flex items-center gap-2 text-[11px] font-medium tracking-[0.12em] text-[#62605b] uppercase">
            <button
              type="button"
              onClick={onBack}
              className="cursor-pointer transition hover:text-[#2e2e2e]"
            >
              All Crockery
            </button>
            <span>/</span>
            <span className="text-[#345837]">{product.category}</span>
          </div>

          <button
            type="button"
            onClick={handleShare}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-[#dedcd6] bg-[#efede7]/75 px-3 py-1.5 text-[11px] font-medium text-[#2e2e2e] transition hover:border-[#345837]"
          >
            <Share2 className="h-3.5 w-3.5 text-[#345837]" />
            {copiedLink ? 'Link Copied' : 'Share'}
          </button>
        </div>

        {/* 2-Column Editorial Product Stage */}
        <div className="animate-fade-up grid grid-cols-1 gap-7 lg:grid-cols-12 lg:gap-12">
          {/* Left: Product Photo Gallery */}
          <div className="lg:col-span-6">
            <div className="lg:sticky lg:top-24">
              <div
                onClick={openZoomViewer}
                className="group relative aspect-[4/4.1] cursor-zoom-in overflow-hidden rounded-[24px] border border-[#dedcd6] bg-[#efede7] sm:rounded-[32px]"
              >
                <img
                  src={activeImage}
                  alt={`${product.name}${selectedColor ? ` in ${selectedColor.name}` : ''}`}
                  fetchPriority="high"
                  className="h-full w-full object-cover transition duration-500 group-hover:scale-[1.02]"
                />

                {/* Top Badges */}
                <div className="pointer-events-none absolute inset-x-4 top-4 flex items-start justify-between gap-2 sm:inset-x-5 sm:top-5">
                  <div className="flex flex-wrap gap-1.5">
                    {product.badge && (
                      <span className="inline-flex items-center gap-1.5 rounded-full bg-[#f6f4f0]/90 px-3.5 py-1.5 text-[11px] font-semibold tracking-[0.12em] text-[#2e2e2e] uppercase backdrop-blur-sm">
                        <span className="h-1.5 w-1.5 rotate-45 bg-[#40ad4b]" />
                        {product.badge}
                      </span>
                    )}
                    {discountPct > 0 && (
                      <span className="rounded-full bg-[#345837] px-3 py-1.5 text-[11px] font-semibold text-[#f6f4f0] uppercase">
                        Save {discountPct}%
                      </span>
                    )}
                  </div>

                  {gallery.length > 1 && (
                    <span className="rounded-full bg-[#2e2e2e]/75 px-3 py-1 text-[11px] font-medium text-[#f6f4f0] backdrop-blur-sm">
                      {activeIndex + 1} / {gallery.length}
                    </span>
                  )}
                </div>

                {/* Click to Zoom Hint Pill */}
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    openZoomViewer();
                  }}
                  aria-label="Zoom product photo"
                  className="absolute right-3.5 bottom-3.5 inline-flex cursor-zoom-in items-center gap-1.5 rounded-full bg-[#2e2e2e]/75 px-3 py-1.5 text-[11px] font-medium text-[#f6f4f0] shadow-sm backdrop-blur-sm transition hover:bg-[#2e2e2e] sm:right-5 sm:bottom-5"
                >
                  <ZoomIn className="h-3.5 w-3.5 text-[#9fe0a6]" />
                  <span>Tap to zoom</span>
                </button>

                {/* Prev / Next Gallery Arrows */}
                {gallery.length > 1 && (
                  <>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handlePrevPhoto();
                      }}
                      aria-label="Previous photo"
                      className="absolute top-1/2 left-3 flex h-10 w-10 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full bg-[#f6f4f0]/90 text-[#2e2e2e] shadow-sm backdrop-blur-sm transition hover:bg-white"
                    >
                      <ChevronLeft className="h-5 w-5" />
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleNextPhoto();
                      }}
                      aria-label="Next photo"
                      className="absolute top-1/2 right-3 flex h-10 w-10 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full bg-[#f6f4f0]/90 text-[#2e2e2e] shadow-sm backdrop-blur-sm transition hover:bg-white"
                    >
                      <ChevronRight className="h-5 w-5" />
                    </button>
                  </>
                )}

                {!product.inStock && (
                  <div className="absolute inset-0 flex items-center justify-center bg-[#f6f4f0]/75 backdrop-blur-[2px]">
                    <span className="rounded-full border border-[#2e2e2e]/20 bg-[#f6f4f0] px-5 py-2 text-xs font-semibold tracking-[0.16em] uppercase">
                      Currently Sold Out
                    </span>
                  </div>
                )}
              </div>

              {/* Thumbnail Strip */}
              {gallery.length > 1 && (
                <div className="no-scrollbar mt-3 flex gap-2.5 overflow-x-auto pb-1 sm:mt-4 sm:gap-3">
                  {gallery.map((src, idx) => (
                    <button
                      key={src}
                      type="button"
                      onClick={() => setActiveIndex(idx)}
                      aria-label={`View image ${idx + 1}`}
                      className={`h-16 w-16 shrink-0 cursor-pointer overflow-hidden rounded-2xl border-2 bg-[#efede7] transition sm:h-20 sm:w-20 ${
                        idx === activeIndex
                          ? 'border-[#345837] opacity-100'
                          : 'border-transparent opacity-65 hover:opacity-100'
                      }`}
                    >
                      <img src={src} alt="" className="h-full w-full object-cover" />
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Right: Details & Frictionless COD Actions */}
          <div className="flex flex-col lg:col-span-6">
            <div className="flex items-center gap-2 text-[11px] font-medium tracking-[0.14em] text-[#62605b] uppercase">
              <span>{product.subtitle}</span>
              <span>·</span>
              <span className="font-mono">{product.sku}</span>
            </div>

            <h1 className="mt-2 font-editorial text-3xl leading-[1.1] font-medium text-[#2e2e2e] sm:text-5xl">
              {product.name}
            </h1>

            {/* Price & COD Badge */}
            <div className="mt-5 flex flex-wrap items-center gap-3 border-b border-[#dedcd6] pb-5">
              <span className="text-2xl font-bold tracking-tight text-[#2e2e2e] sm:text-3xl">
                {formatPKR(product.price)}
              </span>
              {product.compareAtPrice && product.compareAtPrice > product.price && (
                <span className="text-base text-[#62605b] line-through">
                  {formatPKR(product.compareAtPrice)}
                </span>
              )}
              <span className="ml-auto inline-flex items-center gap-1.5 rounded-full bg-[#e8f2ea] px-3.5 py-1.5 text-xs font-semibold text-[#345837]">
                <span className="h-1.5 w-1.5 rounded-full bg-[#40ad4b]" />
                Cash on Delivery Only
              </span>
            </div>

            {/* Description */}
            <p className="mt-5 text-sm leading-relaxed text-[#4f4d48] sm:text-[15px]">
              {product.description}
            </p>

            {/* Color Variants Selector (only shown when item has color variants) */}
            {product.colors.length > 0 && (
              <div className="mt-6">
                <div className="text-xs font-medium tracking-[0.1em] text-[#62605b] uppercase">
                  Glaze Color:{' '}
                  <span className="font-semibold text-[#2e2e2e]">{selectedColor?.name}</span>
                </div>
                <div className="mt-3 flex flex-wrap gap-2.5">
                  {product.colors.map((color) => {
                    const active = selectedColor?.id === color.id;
                    return (
                      <button
                        key={color.id}
                        type="button"
                        disabled={!color.inStock}
                        onClick={() => handleSelectColor(color)}
                        className={`flex min-h-[42px] cursor-pointer items-center gap-2.5 rounded-full border px-4 py-2 text-xs font-medium transition ${
                          active
                            ? 'border-[#345837] bg-[#345837]/10 text-[#2e2e2e]'
                            : 'border-[#dedcd6] bg-[#efede7]/70 text-[#62605b] hover:border-[#2e2e2e]/40'
                        } ${!color.inStock ? 'cursor-not-allowed opacity-40 line-through' : ''}`}
                      >
                        <span
                          className="h-4 w-4 rounded-full border border-black/15"
                          style={{ backgroundColor: color.hex }}
                        />
                        {color.name}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Quantity Stepper */}
            <div className="mt-6 flex items-center justify-between rounded-2xl border border-[#dedcd6] bg-[#efede7]/65 px-4 py-3">
              <div>
                <span className="text-xs font-semibold tracking-[0.1em] text-[#2e2e2e] uppercase">
                  Quantity
                </span>
                <p className="text-[11px] text-[#62605b]">
                  Subtotal: <strong className="text-[#2e2e2e]">{formatPKR(product.price * quantity)}</strong>
                </p>
              </div>

              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                  aria-label="Decrease quantity"
                  className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border border-[#dedcd6] bg-[#f6f4f0] text-[#2e2e2e] hover:border-[#2e2e2e]"
                >
                  <Minus className="h-4 w-4" />
                </button>
                <span className="w-7 text-center text-sm font-semibold">{quantity}</span>
                <button
                  type="button"
                  onClick={() => setQuantity((q) => Math.min(20, q + 1))}
                  aria-label="Increase quantity"
                  className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border border-[#dedcd6] bg-[#f6f4f0] text-[#2e2e2e] hover:border-[#2e2e2e]"
                >
                  <Plus className="h-4 w-4" />
                </button>
              </div>
            </div>

            {/* Primary Order CTAs */}
            <div className="mt-6 space-y-2.5">
              <div className="flex flex-col gap-2.5 sm:flex-row">
                <button
                  type="button"
                  disabled={!product.inStock}
                  onClick={() => onQuickOrder(product, selectedColor, quantity)}
                  className="flex min-h-[52px] flex-1 cursor-pointer items-center justify-center gap-2 rounded-full bg-[#345837] px-6 py-3.5 text-sm font-semibold text-[#f6f4f0] transition hover:bg-[#2a472c] active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <Sparkles className="h-4 w-4 text-[#9fe0a6]" />
                  Order Now (COD) · {formatPKR(product.price * quantity)}
                </button>

                <button
                  type="button"
                  disabled={!product.inStock}
                  onClick={handleAdd}
                  className={`flex min-h-[52px] cursor-pointer items-center justify-center gap-2 rounded-full border px-6 py-3.5 text-sm font-medium transition active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-40 ${
                    justAdded
                      ? 'border-[#3a8241] bg-[#3a8241]/10 text-[#345837]'
                      : 'border-[#2e2e2e]/25 bg-transparent text-[#2e2e2e] hover:border-[#2e2e2e] hover:bg-[#2e2e2e] hover:text-[#f6f4f0]'
                  }`}
                >
                  {justAdded ? (
                    <>
                      <Check className="h-4 w-4" />
                      Added to Bag
                    </>
                  ) : (
                    <>
                      <Plus className="h-4 w-4" />
                      Add to Bag
                    </>
                  )}
                </button>
              </div>

              <a
                href={whatsappDirectUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="flex min-h-[46px] w-full items-center justify-center gap-2 rounded-full border border-[#3a8241]/30 bg-[#e8f2ea]/65 px-5 py-3 text-xs font-semibold text-[#345837] transition hover:bg-[#e8f2ea]"
              >
                <MessageCircle className="h-4 w-4" />
                Quick Order or Ask on WhatsApp (+92 341 8126442)
              </a>
            </div>

            {/* Trust Pillars */}
            <div className="mt-6 grid grid-cols-3 gap-2.5 rounded-2xl border border-[#dedcd6] bg-[#efede7]/55 p-4 text-center">
              <div>
                <Banknote className="mx-auto h-4 w-4 text-[#345837]" />
                <div className="mt-1.5 text-[11px] font-semibold text-[#2e2e2e]">Pay on Delivery</div>
                <div className="text-[10px] text-[#62605b]">Zero advance</div>
              </div>
              <div>
                <ShieldCheck className="mx-auto h-4 w-4 text-[#345837]" />
                <div className="mt-1.5 text-[11px] font-semibold text-[#2e2e2e]">Safe Packing</div>
                <div className="text-[10px] text-[#62605b]">Damage covered</div>
              </div>
              <div>
                <Truck className="mx-auto h-4 w-4 text-[#345837]" />
                <div className="mt-1.5 text-[11px] font-semibold text-[#2e2e2e]">2–4 Days</div>
                <div className="text-[10px] text-[#62605b]">All Pakistan</div>
              </div>
            </div>

            {/* Clean Specifications Card */}
            <div className="mt-6 rounded-[24px] border border-[#dedcd6] bg-white p-5">
              <h2 className="font-editorial text-xl font-medium text-[#2e2e2e]">
                Specifications & Delivery
              </h2>
              <dl className="mt-4 divide-y divide-[#dedcd6]/70 text-xs">
                <div className="flex justify-between gap-4 py-2.5 first:pt-0">
                  <dt className="text-[#62605b]">Material</dt>
                  <dd className="text-right font-medium text-[#2e2e2e]">{product.material}</dd>
                </div>
                <div className="flex justify-between gap-4 py-2.5">
                  <dt className="text-[#62605b]">Dimensions / Set</dt>
                  <dd className="text-right font-medium text-[#2e2e2e]">{product.dimensions}</dd>
                </div>
                <div className="flex justify-between gap-4 py-2.5">
                  <dt className="text-[#62605b]">Care</dt>
                  <dd className="text-right font-medium text-[#2e2e2e]">{product.care}</dd>
                </div>
                <div className="flex justify-between gap-4 py-2.5">
                  <dt className="text-[#62605b]">Delivery Fee</dt>
                  <dd className="text-right font-medium text-[#2e2e2e]">
                    {formatPKR(settings.deliveryFee)} (Free above {formatPKR(settings.freeDeliveryThreshold)})
                  </dd>
                </div>
                <div className="flex justify-between gap-4 py-2.5 last:pb-0">
                  <dt className="text-[#62605b]">Breakage &amp; Returns</dt>
                  <dd className="text-right font-medium text-[#2e2e2e]">
                    <div>Broken piece? Free replacement in your next order.</div>
                    <button
                      type="button"
                      onClick={() => onOpenPolicies('returns')}
                      className="mt-0.5 cursor-pointer text-[11px] font-semibold text-[#345837] hover:underline"
                    >
                      Read Return &amp; Exchange Policy →
                    </button>
                  </dd>
                </div>
              </dl>
            </div>
          </div>
        </div>

        {/* Compact Related Products Strip */}
        {relatedProducts.length > 0 && (
          <section className="mt-12 border-t border-[#dedcd6] pt-10 sm:mt-16 sm:pt-12">
            <div className="flex items-end justify-between gap-4">
              <div>
                <span className="text-[11px] font-semibold tracking-[0.14em] text-[#345837] uppercase">
                  Continue Exploring
                </span>
                <h2 className="mt-1 font-editorial text-2xl font-medium text-[#2e2e2e] sm:text-3xl">
                  More From ZARMALL
                </h2>
              </div>
              <button
                type="button"
                onClick={onBack}
                className="cursor-pointer rounded-full border border-[#dedcd6] bg-[#efede7]/70 px-4 py-2 text-xs font-medium text-[#2e2e2e] transition hover:border-[#2e2e2e]"
              >
                View All
              </button>
            </div>

            <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4 sm:gap-4">
              {relatedProducts.map((rel) => {
                const defaultRelColor =
                  rel.colors.find((c) => c.inStock) ?? rel.colors[0];
                return (
                  <article
                    key={rel.id}
                    className="group flex flex-col overflow-hidden rounded-[20px] border border-[#dedcd6] bg-[#efede7]/65 transition hover:border-[#345837]/40 hover:shadow-[0_12px_28px_rgba(46,46,46,0.06)]"
                  >
                    <button
                      type="button"
                      onClick={() => onSelectProduct(rel, defaultRelColor)}
                      className="relative aspect-square w-full cursor-pointer overflow-hidden bg-[#dedcd6] text-left"
                    >
                      <img
                        src={defaultRelColor?.image || rel.image}
                        alt={rel.name}
                        loading="lazy"
                        className="h-full w-full object-cover transition duration-500 group-hover:scale-[1.04]"
                      />
                      {rel.badge && (
                        <span className="absolute top-2 left-2 inline-flex items-center gap-1 rounded-full bg-[#f6f4f0]/90 px-2 py-0.5 text-[9px] font-semibold tracking-[0.08em] text-[#2e2e2e] uppercase">
                          <span className="h-1.5 w-1.5 rotate-45 bg-[#40ad4b]" />
                          {rel.badge}
                        </span>
                      )}
                    </button>

                    <div className="flex flex-1 flex-col justify-between p-3">
                      <button
                        type="button"
                        onClick={() => onSelectProduct(rel, defaultRelColor)}
                        className="cursor-pointer text-left"
                      >
                        <h3 className="line-clamp-2 text-xs leading-snug font-medium text-[#2e2e2e] transition group-hover:text-[#345837] sm:text-[13px]">
                          {rel.name}
                        </h3>
                      </button>

                      <div className="mt-2.5 flex items-center justify-between gap-2">
                        <div>
                          <div className="text-xs font-bold text-[#345837] sm:text-sm">
                            {formatPKR(rel.price)}
                          </div>
                          {rel.colors.length > 0 && (
                            <div className="mt-1 flex items-center gap-1">
                              {rel.colors.slice(0, 4).map((c) => (
                                <span
                                  key={c.id}
                                  className="h-2.5 w-2.5 rounded-full border border-black/15"
                                  style={{ backgroundColor: c.hex }}
                                  title={c.name}
                                />
                              ))}
                            </div>
                          )}
                        </div>

                        <button
                          type="button"
                          disabled={!rel.inStock}
                          onClick={() => onAddToBag(rel, defaultRelColor, 1)}
                          aria-label={`Add ${rel.name} to bag`}
                          className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-full border border-[#345837]/30 bg-white text-[#345837] transition hover:bg-[#345837] hover:text-white disabled:opacity-40"
                        >
                          <Plus className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          </section>
        )}
      </main>

      {/* Clean Minimal Footer (with bottom clearance for mobile sticky COD bar) */}
      <footer className="border-t border-[#dedcd6] bg-[#efede7]/70 pb-20 md:pb-0">
        <div className="mx-auto flex max-w-7xl flex-col items-start justify-between gap-6 px-4 py-10 sm:px-6 md:flex-row md:items-center lg:px-8">
          <div>
            <button type="button" onClick={onBack} className="cursor-pointer" aria-label="ZARMALL Home">
              <BrandLogo variant="dark" className="h-6 w-auto" />
            </button>
            <p className="mt-2.5 max-w-sm text-xs leading-relaxed text-[#62605b]">
              Minimalist stoneware cups, plates, and bowls curated for calm modern homes across Pakistan.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3.5 text-xs font-medium text-[#62605b] sm:gap-4">
            <button
              type="button"
              onClick={onOpenTrack}
              className="cursor-pointer transition hover:text-[#2e2e2e]"
            >
              Track Order
            </button>
            <span>·</span>
            <button
              type="button"
              onClick={() => onOpenPolicies('returns')}
              className="cursor-pointer transition hover:text-[#2e2e2e]"
            >
              Return &amp; Exchange Policy
            </button>
            <span>·</span>
            <button
              type="button"
              onClick={() => onOpenPolicies('shipping')}
              className="cursor-pointer transition hover:text-[#2e2e2e]"
            >
              Shipping &amp; COD
            </button>
            <span>·</span>
            <button
              type="button"
              onClick={() => onOpenPolicies('privacy')}
              className="cursor-pointer transition hover:text-[#2e2e2e]"
            >
              Privacy
            </button>
            <span>·</span>
            <a
              href={`https://wa.me/${toWhatsAppNumber(settings.whatsappNumber)}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 text-[#345837] transition hover:text-[#2e2e2e]"
            >
              <MessageCircle className="h-3.5 w-3.5" />
              WhatsApp · +92 341 8126442
            </a>
            <span>·</span>
            <a href="tel:+923418126442" className="transition hover:text-[#2e2e2e]">
              Call Us
            </a>
          </div>
        </div>
        <div className="border-t border-[#dedcd6]/80 px-4 py-4 text-center text-[11px] text-[#62605b]">
          © {new Date().getFullYear()} {settings.storeName}. All rights reserved · Cash on Delivery Pakistan
        </div>
      </footer>

      {/* Sticky Mobile Bottom COD Bar */}
      <div className="glass-navbar fixed right-0 bottom-0 left-0 z-30 border-t border-white/60 border-b-0 px-3.5 pt-2.5 pb-[max(0.75rem,env(safe-area-inset-bottom))] md:hidden">
        <div className="flex items-center gap-2">
          <div className="min-w-0 pr-1">
            <div className="text-[10px] font-medium text-[#62605b] uppercase">Total COD</div>
            <div className="text-sm font-bold text-[#2e2e2e]">
              {formatPKR(product.price * quantity)}
            </div>
          </div>

          <button
            type="button"
            disabled={!product.inStock}
            onClick={() => onQuickOrder(product, selectedColor, quantity)}
            className="flex min-h-[46px] flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-full bg-[#345837] px-4 py-2.5 text-xs font-semibold text-[#f6f4f0] active:scale-[0.99] disabled:opacity-40"
          >
            <Sparkles className="h-3.5 w-3.5 text-[#9fe0a6]" />
            Order Now · COD
          </button>

          <button
            type="button"
            disabled={!product.inStock}
            onClick={handleAdd}
            aria-label="Add to bag"
            className="flex min-h-[46px] shrink-0 cursor-pointer items-center justify-center rounded-full border border-[#2e2e2e]/20 bg-white/75 px-4 text-xs font-medium text-[#2e2e2e]"
          >
            {justAdded ? <Check className="h-4 w-4 text-[#3a8241]" /> : <Plus className="h-4 w-4" />}
          </button>
        </div>
      </div>
      {/* Fullscreen Click-to-Zoom Lightbox */}
      {zoomOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Zoomed product photo"
          onClick={() => {
            setZoomOpen(false);
            setDeepZoom(false);
          }}
          className="fixed inset-0 z-50 flex flex-col bg-[#1a1a19]/95 text-[#f6f4f0] backdrop-blur-md"
        >
          {/* Top Controls */}
          <div
            onClick={(e) => e.stopPropagation()}
            className="flex items-center justify-between gap-3 px-4 py-3.5 sm:px-6"
          >
            <div className="flex min-w-0 items-center gap-2.5">
              {gallery.length > 1 && (
                <span className="shrink-0 rounded-full bg-white/10 px-3 py-1 text-xs font-medium">
                  {activeIndex + 1} / {gallery.length}
                </span>
              )}
              <span className="truncate text-xs text-[#dedcd6]/80">{product.name}</span>
            </div>

            <div className="flex shrink-0 items-center gap-2">
              <button
                type="button"
                onClick={() => setDeepZoom((z) => !z)}
                className="inline-flex min-h-[36px] cursor-pointer items-center gap-1.5 rounded-full bg-white/10 px-3.5 py-1.5 text-xs font-medium text-white transition hover:bg-white/20"
              >
                {deepZoom ? (
                  <>
                    <ZoomOut className="h-4 w-4 text-[#9fe0a6]" />
                    <span>1× Fit</span>
                  </>
                ) : (
                  <>
                    <ZoomIn className="h-4 w-4 text-[#9fe0a6]" />
                    <span>2× Zoom</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={() => {
                  setZoomOpen(false);
                  setDeepZoom(false);
                }}
                aria-label="Close zoom viewer"
                className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full bg-white/10 text-white transition hover:bg-white/20"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* Center Zoomable Stage */}
          <div className="relative flex flex-1 items-center justify-center overflow-hidden px-4 py-2 sm:px-14">
            {gallery.length > 1 && (
              <>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    handlePrevPhoto();
                  }}
                  aria-label="Previous photo"
                  className="absolute top-1/2 left-3 z-10 flex h-11 w-11 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full bg-white/15 text-white backdrop-blur-sm transition hover:bg-white/25 sm:left-5"
                >
                  <ChevronLeft className="h-5 w-5" />
                </button>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    handleNextPhoto();
                  }}
                  aria-label="Next photo"
                  className="absolute top-1/2 right-3 z-10 flex h-11 w-11 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full bg-white/15 text-white backdrop-blur-sm transition hover:bg-white/25 sm:right-5"
                >
                  <ChevronRight className="h-5 w-5" />
                </button>
              </>
            )}

            <div
              onClick={(e) => {
                e.stopPropagation();
                if (!deepZoom) {
                  const rect = e.currentTarget.getBoundingClientRect();
                  const x = Math.max(0, Math.min(100, ((e.clientX - rect.left) / rect.width) * 100));
                  const y = Math.max(0, Math.min(100, ((e.clientY - rect.top) / rect.height) * 100));
                  setPanOrigin({ x, y });
                }
                setDeepZoom((z) => !z);
              }}
              onMouseMove={handleZoomMouseMove}
              className={`relative max-h-[76vh] max-w-full overflow-hidden rounded-2xl ${
                deepZoom ? 'cursor-zoom-out' : 'cursor-zoom-in'
              }`}
            >
              <img
                src={activeImage}
                alt={`${product.name}${selectedColor ? ` in ${selectedColor.name}` : ''}`}
                style={{
                  transformOrigin: `${panOrigin.x}% ${panOrigin.y}%`,
                  transform: deepZoom ? 'scale(2.1)' : 'scale(1)',
                }}
                className="max-h-[76vh] w-auto max-w-[92vw] rounded-2xl object-contain transition-transform duration-200 ease-out select-none"
              />
            </div>
          </div>

          {/* Bottom Thumbnails Strip */}
          {gallery.length > 1 && (
            <div
              onClick={(e) => e.stopPropagation()}
              className="no-scrollbar flex items-center justify-center gap-2 overflow-x-auto px-4 pt-2 pb-[max(1rem,env(safe-area-inset-bottom))]"
            >
              {gallery.map((src, idx) => (
                <button
                  key={src}
                  type="button"
                  onClick={() => {
                    setDeepZoom(false);
                    setActiveIndex(idx);
                  }}
                  aria-label={`Zoom image ${idx + 1}`}
                  className={`h-12 w-12 shrink-0 cursor-pointer overflow-hidden rounded-xl border-2 transition sm:h-14 sm:w-14 ${
                    idx === activeIndex
                      ? 'border-[#40ad4b] opacity-100'
                      : 'border-transparent opacity-50 hover:opacity-90'
                  }`}
                >
                  <img src={src} alt="" className="h-full w-full object-cover" />
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
