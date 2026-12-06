import React, { useMemo, useState } from 'react';
import {
  Banknote,
  Lock,
  MessageCircle,
  Package,
  Search,
  ShieldCheck,
  ShoppingBag,
  SlidersHorizontal,
  Truck,
  X,
} from 'lucide-react';
import { CartItem, ColorVariant, Order, Product, ProductCategory, StoreSettings } from '../types';
import { BrandLogo } from '../components/BrandLogo';
import { ProductCard } from '../components/ProductCard';
import { ProductDetailModal } from '../components/ProductDetailModal';
import { CheckoutDrawer } from '../components/CheckoutDrawer';
import { TrackOrderModal } from '../components/TrackOrderModal';
import { formatPKR, toWhatsAppNumber } from '../lib/format';

interface StorefrontPageProps {
  products: Product[];
  settings: StoreSettings;
  onOpenAdmin: () => void;
}

type CategoryFilter = 'all' | ProductCategory;
type SortOption = 'featured' | 'price-asc' | 'price-desc';

const CATEGORY_TABS: { id: CategoryFilter; label: string; shortLabel: string }[] = [
  { id: 'all', label: 'All Collection', shortLabel: 'All' },
  { id: 'cups', label: 'Cups', shortLabel: 'Cups' },
  { id: 'plates', label: 'Plates', shortLabel: 'Plates' },
  { id: 'bowls', label: 'Bowls', shortLabel: 'Bowls' },
];

export const StorefrontPage: React.FC<StorefrontPageProps> = ({
  products,
  settings,
  onOpenAdmin,
}) => {
  const [category, setCategory] = useState<CategoryFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState<SortOption>('featured');

  // Shopping Bag state
  const [bagItems, setBagItems] = useState<CartItem[]>([]);
  // Quick COD order item (isolated so quick ordering doesn't overwrite user's bag)
  const [quickOrderItems, setQuickOrderItems] = useState<CartItem[] | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [drawerMode, setDrawerMode] = useState<'bag' | 'checkout'>('bag');

  // Quick view & tracking modals
  const [inspected, setInspected] = useState<{
    product: Product;
    color?: ColorVariant;
  } | null>(null);
  const [trackOpen, setTrackOpen] = useState(false);

  const counts = useMemo(
    () => ({
      all: products.length,
      cups: products.filter((p) => p.category === 'cups').length,
      plates: products.filter((p) => p.category === 'plates').length,
      bowls: products.filter((p) => p.category === 'bowls').length,
    }),
    [products]
  );

  const visibleTabs = useMemo(
    () => CATEGORY_TABS.filter((t) => t.id === 'all' || counts[t.id] > 0),
    [counts]
  );

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    let list = products.filter((p) => {
      if (category !== 'all' && p.category !== category) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.subtitle.toLowerCase().includes(q) ||
        p.description.toLowerCase().includes(q) ||
        p.colors.some((c) => c.name.toLowerCase().includes(q))
      );
    });

    if (sortBy === 'price-asc') {
      list = [...list].sort((a, b) => a.price - b.price);
    } else if (sortBy === 'price-desc') {
      list = [...list].sort((a, b) => b.price - a.price);
    } else {
      list = [...list].sort((a, b) => Number(Boolean(b.featured)) - Number(Boolean(a.featured)));
    }
    return list;
  }, [products, category, searchQuery, sortBy]);

  const toCartItem = (product: Product, color?: ColorVariant, quantity = 1): CartItem => ({
    productId: product.id,
    sku: product.sku,
    name: product.name,
    category: product.category,
    price: product.price,
    image: color?.image || product.image,
    colorName: color?.name,
    colorHex: color?.hex,
    quantity,
  });

  const handleAddToBag = (product: Product, color?: ColorVariant, quantity = 1) => {
    const newItem = toCartItem(product, color, quantity);
    setBagItems((prev) => {
      const idx = prev.findIndex(
        (i) => i.productId === newItem.productId && i.colorName === newItem.colorName
      );
      if (idx >= 0) {
        const next = [...prev];
        next[idx] = { ...next[idx], quantity: next[idx].quantity + quantity };
        return next;
      }
      return [...prev, newItem];
    });
  };

  const handleQuickOrder = (product: Product, color?: ColorVariant, quantity = 1) => {
    setQuickOrderItems([toCartItem(product, color, quantity)]);
    setDrawerMode('checkout');
    setDrawerOpen(true);
  };

  const handleOpenBag = () => {
    setQuickOrderItems(null);
    setDrawerMode('bag');
    setDrawerOpen(true);
  };

  const activeItems = quickOrderItems ?? bagItems;

  const handleUpdateQty = (index: number, delta: number) => {
    const updater = (prev: CartItem[]) =>
      prev
        .map((item, idx) =>
          idx === index ? { ...item, quantity: item.quantity + delta } : item
        )
        .filter((item) => item.quantity > 0);

    if (quickOrderItems) {
      setQuickOrderItems((prev) => (prev ? updater(prev) : null));
    } else {
      setBagItems(updater);
    }
  };

  const handleRemoveItem = (index: number) => {
    if (quickOrderItems) {
      setQuickOrderItems((prev) => (prev ? prev.filter((_, i) => i !== index) : null));
    } else {
      setBagItems((prev) => prev.filter((_, i) => i !== index));
    }
  };

  const handleOrderPlaced = (_order: Order, wasQuickOrder: boolean) => {
    if (wasQuickOrder) {
      setQuickOrderItems(null);
    } else {
      setBagItems([]);
    }
  };

  const totalBagCount = bagItems.reduce((sum, i) => sum + i.quantity, 0);

  return (
    <div className="min-h-screen overflow-x-clip bg-[#f6f4f0] text-[#2e2e2e]">
      {/* Slim COD Announcement Strip — Mobile-Optimized Wrapping & Spacing */}
      <div className="bg-[#2e2e2e] px-3 py-2 text-center text-[11px] leading-snug font-medium tracking-[0.04em] text-[#dedcd6] sm:px-4 sm:py-2.5 sm:tracking-[0.11em] sm:uppercase">
        <p className="mx-auto flex max-w-7xl items-center justify-center gap-2 text-balance">
          <span className="hidden h-1.5 w-1.5 shrink-0 rotate-45 bg-[#40ad4b] sm:inline-block" />
          <span>{settings.announcementText}</span>
        </p>
      </div>

      {/* Minimal Sticky Frosted-Glass Header (Consistent Across All Viewports) */}
      <header className="glass-navbar sticky top-0 z-40">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-2 px-3.5 py-2.5 sm:gap-3 sm:px-6 sm:py-4 lg:px-8">
          <a
            href="#collection"
            onClick={(e) => {
              e.preventDefault();
              setCategory('all');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            className="shrink-0"
            aria-label="ZARMALL Home"
          >
            <BrandLogo variant="dark" className="h-[20px] w-auto sm:h-7" />
          </a>

          {/* Center Minimal Desktop Navigation */}
          <nav className="hidden items-center gap-7 md:flex">
            {visibleTabs.map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setCategory(tab.id)}
                className={`cursor-pointer text-xs font-medium tracking-[0.14em] uppercase transition ${
                  category === tab.id
                    ? 'text-[#345837] underline decoration-[#40ad4b] decoration-2 underline-offset-8'
                    : 'text-[#62605b] hover:text-[#2e2e2e]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </nav>

          {/* Right Utilities */}
          <div className="flex shrink-0 items-center gap-1.5 sm:gap-3">
            <button
              type="button"
              onClick={() => setTrackOpen(true)}
              className="inline-flex min-h-[36px] cursor-pointer items-center gap-1.5 rounded-full border border-white/70 bg-white/55 px-2.5 py-1.5 text-[11px] font-medium text-[#2e2e2e] shadow-[0_1px_2px_rgba(46,46,46,0.05)] transition hover:border-[#345837] hover:bg-white/80 sm:min-h-[38px] sm:px-3.5 sm:py-2 sm:text-xs"
            >
              <Package className="h-3.5 w-3.5 text-[#345837]" />
              <span className="hidden sm:inline">Track Order</span>
              <span className="sm:hidden">Track</span>
            </button>

            <button
              type="button"
              onClick={handleOpenBag}
              className="relative inline-flex min-h-[36px] cursor-pointer items-center gap-1.5 rounded-full bg-[#2e2e2e]/92 px-3 py-1.5 text-[11px] font-medium text-[#f6f4f0] transition hover:bg-[#345837] sm:min-h-[38px] sm:gap-2 sm:px-4 sm:py-2 sm:text-xs"
            >
              <ShoppingBag className="h-3.5 w-3.5" />
              <span>Bag</span>
              {totalBagCount > 0 && (
                <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-[#40ad4b] px-1.5 text-[10px] font-bold text-white">
                  {totalBagCount}
                </span>
              )}
            </button>
          </div>
        </div>

        {/* Mobile One-Thumb Swipeable Category Rail (Matches Frosted Glass) */}
        <div className="no-scrollbar flex items-center gap-2 overflow-x-auto border-t border-white/50 px-3.5 py-2.5 md:hidden">
          {visibleTabs.map((tab) => {
            const active = category === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setCategory(tab.id)}
                className={`shrink-0 cursor-pointer rounded-full px-3.5 py-1.5 text-xs font-medium transition ${
                  active
                    ? 'bg-[#345837] text-[#f6f4f0] shadow-sm'
                    : 'border border-white/70 bg-white/55 text-[#2e2e2e]'
                }`}
              >
                {tab.shortLabel}{' '}
                <span className={active ? 'text-[#9fe0a6]' : 'text-[#62605b]'}>
                  ({counts[tab.id]})
                </span>
              </button>
            );
          })}
        </div>
      </header>

      {/* Start Directly With Products — Zero Hero Clutter */}
      <main
        id="collection"
        className={`mx-auto max-w-7xl px-3.5 pt-4 sm:px-6 sm:pt-7 lg:px-8 ${
          totalBagCount > 0 ? 'pb-28 md:pb-20' : 'pb-16 sm:pb-20'
        }`}
      >
        {/* Compact Catalog Controls Bar */}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          {/* Desktop Category Pills + Subtle Title */}
          <div className="hidden items-center gap-2 md:flex">
            {visibleTabs.map((tab) => {
              const active = category === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setCategory(tab.id)}
                  className={`cursor-pointer rounded-full px-4 py-2 text-xs font-medium transition ${
                    active
                      ? 'bg-[#2e2e2e] text-[#f6f4f0]'
                      : 'border border-[#dedcd6] bg-[#efede7]/70 text-[#62605b] hover:border-[#2e2e2e]/40 hover:text-[#2e2e2e]'
                  }`}
                >
                  {tab.label}{' '}
                  <span className={active ? 'text-[#9fe0a6]' : 'text-[#9a968d]'}>
                    ({counts[tab.id]})
                  </span>
                </button>
              );
            })}
          </div>

          {/* Mobile & Desktop Search + Sort */}
          <div className="flex items-center gap-2 sm:gap-3">
            <div className="relative flex-1 sm:w-64 lg:w-72">
              <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#62605b]" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search cups, plates, bowls..."
                className="w-full rounded-full border border-[#dedcd6] bg-[#efede7]/65 py-2 pr-8 pl-10 text-base text-[#2e2e2e] outline-none transition focus:border-[#345837] focus:bg-white sm:text-xs"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label="Clear search"
                  className="absolute top-1/2 right-2.5 -translate-y-1/2 p-1 text-[#62605b]"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>

            <div className="flex shrink-0 items-center gap-1.5 rounded-full border border-[#dedcd6] bg-[#efede7]/65 px-3 py-2">
              <SlidersHorizontal className="h-3.5 w-3.5 text-[#62605b]" />
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as SortOption)}
                aria-label="Sort products"
                className="cursor-pointer bg-transparent text-xs font-medium text-[#2e2e2e] outline-none"
              >
                <option value="featured">Featured</option>
                <option value="price-asc">Low → High</option>
                <option value="price-desc">High → Low</option>
              </select>
            </div>
          </div>
        </div>

        {/* Ultra-Slim COD Trust Strip */}
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#62605b] sm:mt-4">
          <span>
            Showing <strong className="text-[#2e2e2e]">{filteredProducts.length}</strong> stoneware{' '}
            {filteredProducts.length === 1 ? 'piece' : 'pieces'}
          </span>
          <div className="flex items-center gap-3 sm:gap-4">
            <span className="inline-flex items-center gap-1">
              <Banknote className="h-3.5 w-3.5 text-[#3a8241]" />
              COD Only
            </span>
            <span className="inline-flex items-center gap-1">
              <ShieldCheck className="h-3.5 w-3.5 text-[#3a8241]" />
              Breakage Replacement
            </span>
            <span className="hidden items-center gap-1 sm:inline-flex">
              <Truck className="h-3.5 w-3.5 text-[#3a8241]" />
              Free above {formatPKR(settings.freeDeliveryThreshold)}
            </span>
          </div>
        </div>

        {/* Large 2-Column Editorial Product Cards Grid (1-Column Full Width on Mobile) */}
        {filteredProducts.length === 0 ? (
          <div className="mt-8 rounded-[24px] border border-[#dedcd6] bg-[#efede7]/60 px-6 py-14 text-center">
            <h2 className="font-editorial text-2xl text-[#2e2e2e]">No matching pieces found</h2>
            <p className="mt-2 text-sm text-[#62605b]">
              Try clearing your search or switching back to All Collection.
            </p>
            <button
              type="button"
              onClick={() => {
                setCategory('all');
                setSearchQuery('');
              }}
              className="mt-5 cursor-pointer rounded-full bg-[#345837] px-6 py-2.5 text-xs font-medium text-[#f6f4f0]"
            >
              Show All {products.length} Products
            </button>
          </div>
        ) : (
          <div className="mt-4 grid grid-cols-1 gap-5 sm:mt-6 sm:gap-8 md:grid-cols-2 lg:gap-10">
            {filteredProducts.map((product, idx) => (
              <ProductCard
                key={product.id}
                product={product}
                priority={idx < 2}
                onQuickOrder={(p, c) => handleQuickOrder(p, c, 1)}
                onAddToBag={(p, c) => handleAddToBag(p, c, 1)}
                onInspect={(p, c) => setInspected({ product: p, color: c })}
              />
            ))}
          </div>
        )}

        {/* Calm Editorial Craft & COD Promise Band */}
        <section className="mt-14 rounded-[26px] bg-[#2e2e2e] px-5 py-9 text-[#dedcd6] sm:mt-20 sm:rounded-[36px] sm:px-12 sm:py-14">
          <div className="grid grid-cols-1 items-center gap-6 lg:grid-cols-12 lg:gap-8">
            <div className="lg:col-span-5">
              <span className="inline-flex items-center gap-2 text-[10px] font-semibold tracking-[0.16em] text-[#9fe0a6] uppercase sm:text-[11px]">
                <span className="h-1.5 w-1.5 rotate-45 bg-[#40ad4b]" />
                The Zarmall Standard
              </span>
              <h2 className="mt-2.5 font-editorial text-3xl leading-tight font-medium text-[#f6f4f0] sm:text-4xl">
                Ordered in 30 seconds. Packed for Pakistan’s roads.
              </h2>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3 sm:gap-6 lg:col-span-7">
              <div className="rounded-2xl border border-[#dedcd6]/15 bg-white/[0.03] p-4 sm:p-5">
                <span className="font-editorial text-2xl text-[#40ad4b]">01</span>
                <h3 className="mt-1.5 font-editorial text-xl text-[#f6f4f0]">Zero Advance Needed</h3>
                <p className="mt-1 text-xs leading-relaxed text-[#dedcd6]/75">
                  100% Cash on Delivery across Pakistan. Pay the rider in PKR only when your stoneware arrives.
                </p>
              </div>
              <div className="rounded-2xl border border-[#dedcd6]/15 bg-white/[0.03] p-4 sm:p-5">
                <span className="font-editorial text-2xl text-[#40ad4b]">02</span>
                <h3 className="mt-1.5 font-editorial text-xl text-[#f6f4f0]">Breakage Protection</h3>
                <p className="mt-1 text-xs leading-relaxed text-[#dedcd6]/75">
                  Multi-layer bubble wrap & corrugated boxes. Free instant replacement if anything chips in transit.
                </p>
              </div>
              <div className="rounded-2xl border border-[#dedcd6]/15 bg-white/[0.03] p-4 sm:p-5">
                <span className="font-editorial text-2xl text-[#40ad4b]">03</span>
                <h3 className="mt-1.5 font-editorial text-xl text-[#f6f4f0]">Everyday Durable</h3>
                <p className="mt-1 text-xs leading-relaxed text-[#dedcd6]/75">
                  High-fired lead-free stoneware built for daily chai, hot curries, microwaves, and dishwashers.
                </p>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* Clean Minimal Footer */}
      <footer className="border-t border-[#dedcd6] bg-[#efede7]/70">
        <div className="mx-auto flex max-w-7xl flex-col items-start justify-between gap-6 px-4 py-10 sm:px-6 md:flex-row md:items-center lg:px-8">
          <div>
            <BrandLogo variant="dark" className="h-6 w-auto" />
            <p className="mt-2.5 max-w-sm text-xs leading-relaxed text-[#62605b]">
              Minimalist stoneware cups, plates, and bowls curated for calm modern homes across Pakistan.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3.5 text-xs font-medium text-[#62605b] sm:gap-4">
            <button
              type="button"
              onClick={() => setTrackOpen(true)}
              className="cursor-pointer transition hover:text-[#2e2e2e]"
            >
              Track Order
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
            <a
              href="tel:+923418126442"
              className="transition hover:text-[#2e2e2e]"
            >
              Call Us
            </a>
            <span>·</span>
            <button
              type="button"
              onClick={onOpenAdmin}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-[#dedcd6] bg-[#f6f4f0] px-3.5 py-1.5 text-[11px] text-[#62605b] transition hover:border-[#2e2e2e] hover:text-[#2e2e2e]"
            >
              <Lock className="h-3 w-3" />
              Store Admin
            </button>
          </div>
        </div>
        <div className="border-t border-[#dedcd6]/80 px-4 py-4 text-center text-[11px] text-[#62605b]">
          © {new Date().getFullYear()} {settings.storeName}. All rights reserved · Cash on Delivery Pakistan
        </div>
      </footer>

      {/* Mobile Floating Bag Bar with Safe Area Inset */}
      {totalBagCount > 0 && !drawerOpen && (
        <div className="fixed right-3.5 bottom-3.5 left-3.5 z-30 pb-[env(safe-area-inset-bottom)] md:hidden">
          <button
            type="button"
            onClick={handleOpenBag}
            className="flex min-h-[50px] w-full cursor-pointer items-center justify-between rounded-full bg-[#345837] px-5 py-3.5 text-sm font-medium text-[#f6f4f0] shadow-[0_14px_30px_rgba(46,46,46,0.3)] active:scale-[0.99]"
          >
            <span className="inline-flex items-center gap-2">
              <ShoppingBag className="h-4 w-4 text-[#9fe0a6]" />
              View Bag ({totalBagCount})
            </span>
            <span className="font-semibold">
              {formatPKR(bagItems.reduce((s, i) => s + i.price * i.quantity, 0))} · COD
            </span>
          </button>
        </div>
      )}

      {/* Product Detail Quick View */}
      <ProductDetailModal
        product={inspected?.product ?? null}
        initialColor={inspected?.color}
        onClose={() => setInspected(null)}
        onQuickOrder={handleQuickOrder}
        onAddToBag={handleAddToBag}
      />

      {/* Quick COD & Bag Checkout Drawer */}
      <CheckoutDrawer
        open={drawerOpen}
        initialMode={drawerMode}
        items={activeItems}
        isQuickOrder={Boolean(quickOrderItems)}
        settings={settings}
        onClose={() => setDrawerOpen(false)}
        onUpdateQty={handleUpdateQty}
        onRemoveItem={handleRemoveItem}
        onOrderPlaced={handleOrderPlaced}
      />

      {/* Order Tracking Modal */}
      <TrackOrderModal open={trackOpen} onClose={() => setTrackOpen(false)} />
    </div>
  );
};
