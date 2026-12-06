import React, { lazy, Suspense, useEffect, useState } from 'react';
import { Product, StoreSettings } from './types';
import { DEFAULT_STORE_SETTINGS, SEED_PRODUCTS } from './data/seedProducts';
import { subscribeProducts, subscribeSettings } from './lib/dataService';
import { StorefrontPage } from './pages/StorefrontPage';

// Code-split the entire Admin Dashboard so shoppers NEVER download admin JS
const AdminPage = lazy(() => import('./pages/AdminPage'));

function isAdminHash(): boolean {
  return window.location.hash.startsWith('#/admin');
}

export const App: React.FC = () => {
  const [routeIsAdmin, setRouteIsAdmin] = useState<boolean>(isAdminHash);
  const [products, setProducts] = useState<Product[]>(SEED_PRODUCTS);
  const [settings, setSettings] = useState<StoreSettings>(DEFAULT_STORE_SETTINGS);

  useEffect(() => {
    const onHashChange = () => setRouteIsAdmin(isAdminHash());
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

  const navigateToAdmin = () => {
    window.location.hash = '#/admin';
    window.scrollTo({ top: 0 });
  };

  const navigateToStore = () => {
    window.location.hash = '#/';
    window.scrollTo({ top: 0 });
  };

  if (routeIsAdmin) {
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
    <StorefrontPage
      products={products}
      settings={settings}
      onOpenAdmin={navigateToAdmin}
    />
  );
};

export default App;
