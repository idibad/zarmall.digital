import React, { lazy, Suspense, useEffect, useMemo, useState } from 'react';
import { CartItem, ColorVariant, Order, Product, StoreSettings } from './types';
import { DEFAULT_STORE_SETTINGS, SEED_PRODUCTS } from './data/seedProducts';
import { subscribeProducts, subscribeSettings } from './lib/dataService';
import { StorefrontPage } from './pages/StorefrontPage';
import { ProductPage } from './pages/ProductPage';
import { CheckoutDrawer } from './components/CheckoutDrawer';
import { TrackOrderModal } from './components/TrackOrderModal';

// Code-split the entire Admin Dashboard so shoppers NEVER download admin JS
const AdminPage = lazy(() => import('./pages/AdminPage'));

type RouteState =
  | { view: 'store' }
  | { view: 'admin' }
  | { view: 'product'; productId: string };

function parseHashRoute(): RouteState {
  const hash = window.location.hash || '#/';
  if (hash.startsWith('#/admin')) {
    return { view: 'admin' };
  }
  const prodMatch = hash.match(/^#\/product\/([^/?#]+)/);
  if (prodMatch) {
    return { view: 'product', productId: decodeURIComponent(prodMatch[1]) };
  }
  return { view: 'store' };
}

export const App: React.FC = () => {
  const [route, setRoute] = useState<RouteState>(parseHashRoute);
  const [products, setProducts] = useState<Product[]>(SEED_PRODUCTS);
  const [settings, setSettings] = useState<StoreSettings>(DEFAULT_STORE_SETTINGS);

  // Shared Bag, Quick COD Checkout & Tracking state across Storefront + Product Details
  const [bagItems, setBagItems] = useState<CartItem[]>([]);
  const [quickOrderItems, setQuickOrderItems] = useState<CartItem[] | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [drawerMode, setDrawerMode] = useState<'bag' | 'checkout'>('bag');
  const [trackOpen, setTrackOpen] = useState(false);
  const [selectedInitialColor, setSelectedInitialColor] = useState<ColorVariant | undefined>(
    undefined
  );

  useEffect(() => {
    const onHashChange = () => {
      setRoute(parseHashRoute());
      window.scrollTo({ top: 0 });
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  useEffect(() => {
    const unsubProducts = subscribeProducts(setProducts);
    const unsubSettings = subscribeSettings(setSettings);
    return () => {
      unsubProducts();
      unsubSettings();
    };
  }, []);

  const toCartItem = (product: Product, color?: ColorVariant, quantity = 1): CartItem => ({
    productId: product.id,
    sku: product.sku,
    name: product.name,
    category: product.category,
    price: product.price,
    image: color?.image || product.image,
    ...(color?.name ? { colorName: color.name } : {}),
    ...(color?.hex ? { colorHex: color.hex } : {}),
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

  const navigateToAdmin = () => {
    window.location.hash = '#/admin';
    window.scrollTo({ top: 0 });
  };

  const navigateToStore = () => {
    setSelectedInitialColor(undefined);
    window.location.hash = '#/';
    window.scrollTo({ top: 0 });
  };

  const navigateToProduct = (product: Product, color?: ColorVariant) => {
    setSelectedInitialColor(color);
    window.location.hash = `#/product/${encodeURIComponent(product.id)}`;
    window.scrollTo({ top: 0 });
  };

  const activeProduct = useMemo(() => {
    if (route.view !== 'product') return null;
    return products.find((p) => p.id === route.productId) ?? null;
  }, [route, products]);

  const totalBagCount = bagItems.reduce((sum, i) => sum + i.quantity, 0);
  const bagSubtotal = bagItems.reduce((sum, i) => sum + i.price * i.quantity, 0);
  const activeDrawerItems = quickOrderItems ?? bagItems;

  if (route.view === 'admin') {
    return (
      <Suspense
        fallback={
          <div className="flex min-h-screen items-center justify-center bg-[#f6f4f0] text-sm text-[#62605b]">
            Loading Store Admin...
          </div>
        }
      >
        <AdminPage
          products={products}
          settings={settings}
          onBackToStore={navigateToStore}
        />
      </Suspense>
    );
  }

  return (
    <>
      {route.view === 'product' && activeProduct ? (
        <ProductPage
          product={activeProduct}
          allProducts={products}
          initialColor={selectedInitialColor}
          settings={settings}
          bagCount={totalBagCount}
          onBack={navigateToStore}
          onSelectProduct={navigateToProduct}
          onQuickOrder={handleQuickOrder}
          onAddToBag={handleAddToBag}
          onOpenBag={handleOpenBag}
          onOpenTrack={() => setTrackOpen(true)}
        />
      ) : (
        <StorefrontPage
          products={products}
          settings={settings}
          bagCount={totalBagCount}
          bagSubtotal={bagSubtotal}
          drawerOpen={drawerOpen}
          onOpenAdmin={navigateToAdmin}
          onSelectProduct={navigateToProduct}
          onQuickOrder={(p, c) => handleQuickOrder(p, c, 1)}
          onAddToBag={(p, c) => handleAddToBag(p, c, 1)}
          onOpenBag={handleOpenBag}
          onOpenTrack={() => setTrackOpen(true)}
        />
      )}

      {/* Shared Quick COD & Bag Checkout Drawer */}
      <CheckoutDrawer
        open={drawerOpen}
        initialMode={drawerMode}
        items={activeDrawerItems}
        isQuickOrder={Boolean(quickOrderItems)}
        settings={settings}
        onClose={() => setDrawerOpen(false)}
        onUpdateQty={handleUpdateQty}
        onRemoveItem={handleRemoveItem}
        onOrderPlaced={handleOrderPlaced}
      />

      {/* Shared Customer Order Tracking Modal */}
      <TrackOrderModal open={trackOpen} onClose={() => setTrackOpen(false)} />
    </>
  );
};

export default App;
