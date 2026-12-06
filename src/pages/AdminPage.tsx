import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Banknote,
  Clock,
  LayoutDashboard,
  Lock,
  LogOut,
  Package,
  Settings,
  ShoppingBag,
  TrendingUp,
  Users,
} from 'lucide-react';
import { CustomerNoteRecord, Order, Product, StoreSettings } from '../types';
import {
  AdminUser,
  deriveCustomers,
  signInAdmin,
  signOutAdmin,
  subscribeAdminAuth,
  subscribeCustomerNotes,
  subscribeOrders,
} from '../lib/dataService';
import { isFirebaseConfigured } from '../lib/firebase';
import { formatDateShort, formatPKR, ORDER_STATUS_FLOW, ORDER_STATUS_META } from '../lib/format';
import { BrandLogo } from '../components/BrandLogo';
import { OrdersManager } from '../components/admin/OrdersManager';
import { CustomersManager } from '../components/admin/CustomersManager';
import { ProductsManager } from '../components/admin/ProductsManager';
import { SettingsManager } from '../components/admin/SettingsManager';

interface AdminPageProps {
  products: Product[];
  settings: StoreSettings;
  onBackToStore: () => void;
}

type AdminTab = 'overview' | 'orders' | 'customers' | 'products' | 'settings';

export const AdminPage: React.FC<AdminPageProps> = ({
  products,
  settings,
  onBackToStore,
}) => {
  const [user, setUser] = useState<AdminUser | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [tab, setTab] = useState<AdminTab>('overview');

  // Login form state
  const [email, setEmail] = useState(isFirebaseConfigured ? '' : 'admin@zarmall.digital');
  const [password, setPassword] = useState(isFirebaseConfigured ? '' : 'zarmall2026');
  const [authError, setAuthError] = useState('');
  const [loggingIn, setLoggingIn] = useState(false);

  // Live Admin data
  const [orders, setOrders] = useState<Order[]>([]);
  const [customerNotes, setCustomerNotes] = useState<Record<string, CustomerNoteRecord>>({});

  useEffect(() => {
    return subscribeAdminAuth((u) => {
      setUser(u);
      setAuthReady(true);
    });
  }, []);

  useEffect(() => {
    if (!user) return;
    const unsubOrders = subscribeOrders(setOrders);
    const unsubNotes = subscribeCustomerNotes(setCustomerNotes);
    return () => {
      unsubOrders();
      unsubNotes();
    };
  }, [user]);

  const customers = useMemo(() => deriveCustomers(orders, customerNotes), [orders, customerNotes]);

  const metrics = useMemo(() => {
    const activeOrders = orders.filter((o) => o.status !== 'cancelled' && o.status !== 'returned');
    const totalRevenue = activeOrders.reduce((s, o) => s + o.total, 0);
    const deliveredRevenue = orders
      .filter((o) => o.status === 'delivered')
      .reduce((s, o) => s + o.total, 0);
    const pendingOrders = orders.filter((o) => o.status === 'pending');
    const pendingValue = pendingOrders.reduce((s, o) => s + o.total, 0);
    const repeatCustomers = customers.filter((c) => c.totalOrders >= 2).length;
    const avgOrder = activeOrders.length > 0 ? totalRevenue / activeOrders.length : 0;

    // Top cities
    const cityCounts = new Map<string, { orders: number; revenue: number }>();
    for (const o of activeOrders) {
      const prev = cityCounts.get(o.city) ?? { orders: 0, revenue: 0 };
      cityCounts.set(o.city, { orders: prev.orders + 1, revenue: prev.revenue + o.total });
    }
    const topCities = Array.from(cityCounts.entries())
      .map(([city, stats]) => ({ city, ...stats }))
      .sort((a, b) => b.revenue - a.revenue)
      .slice(0, 5);

    return {
      totalRevenue,
      deliveredRevenue,
      pendingCount: pendingOrders.length,
      pendingValue,
      totalCustomers: customers.length,
      repeatCustomers,
      avgOrder,
      topCities,
    };
  }, [orders, customers]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    setLoggingIn(true);
    try {
      await signInAdmin(email, password);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Invalid credentials.');
    } finally {
      setLoggingIn(false);
    }
  };

  if (!authReady) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#f6f4f0] text-sm text-[#62605b]">
        Loading ZARMALL Admin...
      </div>
    );
  }

  // ===== ADMIN LOGIN GATE =====
  if (!user) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-[#f6f4f0] px-4 py-12">
        <div className="w-full max-w-md rounded-[32px] border border-[#dedcd6] bg-white p-8 shadow-sm sm:p-10">
          <div className="flex flex-col items-center text-center">
            <BrandLogo variant="dark" className="h-7 w-auto" />
            <span className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-[#efede7] px-3 py-1 text-[10px] font-semibold tracking-[0.14em] text-[#345837] uppercase">
              <Lock className="h-3 w-3" />
              Store Operations Portal
            </span>
            <h1 className="mt-3 font-editorial text-3xl font-medium text-[#2e2e2e]">
              Admin Sign In
            </h1>
            <p className="mt-1 text-xs text-[#62605b]">
              Manage COD orders, customers, and your 20-piece crockery catalog.
            </p>
          </div>

          {!isFirebaseConfigured && (
            <div className="mt-5 rounded-2xl border border-[#3a8241]/25 bg-[#e8f2ea]/70 p-3.5 text-center text-xs text-[#345837]">
              <strong>Local Demo Mode Active:</strong> Demo credentials are pre-filled so you can
              explore the full admin dashboard right away.
            </div>
          )}

          <form onSubmit={handleLogin} className="mt-6 space-y-4">
            <div>
              <label className="mb-1.5 block text-xs font-semibold tracking-[0.08em] uppercase">
                Admin Email
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="admin@zarmall.pk"
                className="w-full rounded-xl border border-[#dedcd6] bg-[#f6f4f0] px-4 py-3 text-sm outline-none focus:border-[#345837]"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold tracking-[0.08em] uppercase">
                Password
              </label>
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full rounded-xl border border-[#dedcd6] bg-[#f6f4f0] px-4 py-3 text-sm outline-none focus:border-[#345837]"
              />
            </div>

            {authError && (
              <div className="rounded-xl bg-[#f5e7e6] px-4 py-2.5 text-xs font-medium text-[#8a322d]">
                {authError}
              </div>
            )}

            <button
              type="submit"
              disabled={loggingIn}
              className="w-full cursor-pointer rounded-full bg-[#345837] py-3.5 text-sm font-medium text-[#f6f4f0] transition hover:bg-[#2a472c] disabled:opacity-50"
            >
              {loggingIn ? 'Signing in...' : 'Sign In to Dashboard'}
            </button>
          </form>

          <button
            type="button"
            onClick={onBackToStore}
            className="mt-5 flex w-full cursor-pointer items-center justify-center gap-1.5 text-xs font-medium text-[#62605b] hover:text-[#2e2e2e]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Return to Storefront
          </button>
        </div>
      </div>
    );
  }

  // ===== AUTHENTICATED ADMIN SHELL =====
  const NAV_ITEMS: { id: AdminTab; label: string; icon: React.ReactNode; badge?: number }[] = [
    { id: 'overview', label: 'Overview', icon: <LayoutDashboard className="h-4 w-4" /> },
    {
      id: 'orders',
      label: 'Orders',
      icon: <ShoppingBag className="h-4 w-4" />,
      badge: metrics.pendingCount > 0 ? metrics.pendingCount : undefined,
    },
    { id: 'customers', label: 'Customers', icon: <Users className="h-4 w-4" /> },
    { id: 'products', label: 'Products', icon: <Package className="h-4 w-4" /> },
    { id: 'settings', label: 'Settings', icon: <Settings className="h-4 w-4" /> },
  ];

  return (
    <div className="min-h-screen bg-[#f6f4f0] text-[#2e2e2e] lg:flex">
      {/* Desktop Dark Charcoal Sidebar */}
      <aside className="no-print flex flex-col justify-between bg-[#2e2e2e] px-5 py-6 text-[#dedcd6] lg:sticky lg:top-0 lg:h-screen lg:w-64 lg:shrink-0">
        <div>
          <div className="flex items-center justify-between">
            <BrandLogo variant="light" className="h-6 w-auto" />
            <span className="rounded-full bg-white/10 px-2 py-0.5 text-[10px] font-semibold text-[#9fe0a6] uppercase">
              {user.mode === 'firebase' ? 'Live' : 'Demo'}
            </span>
          </div>

          <nav className="no-scrollbar mt-5 flex gap-1.5 overflow-x-auto pb-1 lg:mt-8 lg:flex-col lg:overflow-visible">
            {NAV_ITEMS.map((item) => {
              const active = tab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setTab(item.id)}
                  className={`flex shrink-0 cursor-pointer items-center justify-between gap-3 rounded-xl px-3.5 py-2.5 text-xs font-medium transition ${
                    active
                      ? 'bg-[#345837] text-[#f6f4f0]'
                      : 'text-[#dedcd6]/75 hover:bg-white/5 hover:text-white'
                  }`}
                >
                  <span className="flex items-center gap-2.5">
                    {item.icon}
                    {item.label}
                  </span>
                  {item.badge !== undefined && (
                    <span className="rounded-full bg-[#40ad4b] px-2 py-0.5 text-[10px] font-bold text-white">
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        <div className="mt-6 hidden space-y-2 border-t border-white/10 pt-5 lg:block">
          <div className="truncate px-2 text-[11px] text-[#dedcd6]/60">{user.email}</div>
          <button
            type="button"
            onClick={onBackToStore}
            className="flex w-full cursor-pointer items-center gap-2 rounded-xl px-3 py-2 text-xs text-[#dedcd6] transition hover:bg-white/5"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            View Storefront
          </button>
          <button
            type="button"
            onClick={() => signOutAdmin()}
            className="flex w-full cursor-pointer items-center gap-2 rounded-xl px-3 py-2 text-xs text-[#e39b96] transition hover:bg-white/5"
          >
            <LogOut className="h-3.5 w-3.5" />
            Sign Out
          </button>
        </div>
      </aside>

      {/* Main Content Workspace */}
      <main className="flex-1 px-4 py-6 sm:px-8 lg:px-10 lg:py-9">
        <div className="mx-auto max-w-6xl">
        {/* Mobile top action bar */}
        <div className="no-print mb-5 flex items-center justify-between lg:hidden">
          <button
            type="button"
            onClick={onBackToStore}
            className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-medium text-[#62605b]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Storefront
          </button>
          <button
            type="button"
            onClick={() => signOutAdmin()}
            className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-medium text-[#8a322d]"
          >
            <LogOut className="h-3.5 w-3.5" />
            Sign Out
          </button>
        </div>

        {/* OVERVIEW TAB */}
        {tab === 'overview' && (
          <div className="space-y-6">
            <div>
              <h1 className="font-editorial text-3xl font-medium text-[#2e2e2e] sm:text-4xl">
                Store Overview
              </h1>
              <p className="text-xs text-[#62605b]">
                Real-time COD revenue, fulfillment pipeline, and customer insights for ZARMALL.
              </p>
            </div>

            {/* KPI Grid */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
              <div className="rounded-[24px] border border-[#dedcd6] bg-white p-5">
                <div className="flex items-center justify-between text-xs text-[#62605b]">
                  <span>Active COD Sales</span>
                  <Banknote className="h-4 w-4 text-[#345837]" />
                </div>
                <div className="mt-3 text-2xl font-bold text-[#2e2e2e]">
                  {formatPKR(metrics.totalRevenue)}
                </div>
                <div className="mt-1 text-[11px] text-[#3a8241]">
                  {formatPKR(metrics.deliveredRevenue)} collected & delivered
                </div>
              </div>

              <div className="rounded-[24px] border border-[#dedcd6] bg-white p-5">
                <div className="flex items-center justify-between text-xs text-[#62605b]">
                  <span>Pending Confirmation</span>
                  <Clock className="h-4 w-4 text-[#c49231]" />
                </div>
                <div className="mt-3 text-2xl font-bold text-[#2e2e2e]">
                  {metrics.pendingCount} Order(s)
                </div>
                <div className="mt-1 text-[11px] text-[#876424]">
                  {formatPKR(metrics.pendingValue)} awaiting WhatsApp / call
                </div>
              </div>

              <div className="rounded-[24px] border border-[#dedcd6] bg-white p-5">
                <div className="flex items-center justify-between text-xs text-[#62605b]">
                  <span>Total Customers</span>
                  <Users className="h-4 w-4 text-[#345837]" />
                </div>
                <div className="mt-3 text-2xl font-bold text-[#2e2e2e]">
                  {metrics.totalCustomers}
                </div>
                <div className="mt-1 text-[11px] text-[#62605b]">
                  {metrics.repeatCustomers} repeat buyer(s)
                </div>
              </div>

              <div className="rounded-[24px] border border-[#dedcd6] bg-white p-5">
                <div className="flex items-center justify-between text-xs text-[#62605b]">
                  <span>Avg. Order Value</span>
                  <TrendingUp className="h-4 w-4 text-[#40ad4b]" />
                </div>
                <div className="mt-3 text-2xl font-bold text-[#2e2e2e]">
                  {formatPKR(metrics.avgOrder)}
                </div>
                <div className="mt-1 text-[11px] text-[#62605b]">
                  {products.filter((p) => p.inStock).length}/{products.length} products in stock
                </div>
              </div>
            </div>

            {/* Pipeline & Top Cities */}
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
              <div className="rounded-[24px] border border-[#dedcd6] bg-white p-6 lg:col-span-7">
                <div className="flex items-center justify-between">
                  <h2 className="font-editorial text-2xl font-medium text-[#2e2e2e]">
                    COD Fulfillment Pipeline
                  </h2>
                  <button
                    type="button"
                    onClick={() => setTab('orders')}
                    className="cursor-pointer text-xs font-medium text-[#345837] hover:underline"
                  >
                    Manage all orders →
                  </button>
                </div>

                <div className="mt-5 space-y-3">
                  {ORDER_STATUS_FLOW.map((st) => {
                    const count = orders.filter((o) => o.status === st).length;
                    const pct = orders.length > 0 ? Math.round((count / orders.length) * 100) : 0;
                    const meta = ORDER_STATUS_META[st];
                    return (
                      <div key={st} className="space-y-1">
                        <div className="flex justify-between text-xs">
                          <span className="font-medium text-[#2e2e2e]">{meta.label}</span>
                          <span className="text-[#62605b]">
                            {count} ({pct}%)
                          </span>
                        </div>
                        <div className="h-2 w-full overflow-hidden rounded-full bg-[#efede7]">
                          <div
                            className={`h-full rounded-full ${meta.dot}`}
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="rounded-[24px] border border-[#dedcd6] bg-white p-6 lg:col-span-5">
                <h2 className="font-editorial text-2xl font-medium text-[#2e2e2e]">
                  Top Cities (PKR)
                </h2>
                <div className="mt-5 space-y-3">
                  {metrics.topCities.length === 0 ? (
                    <p className="text-xs text-[#62605b]">No orders yet.</p>
                  ) : (
                    metrics.topCities.map((c) => (
                      <div
                        key={c.city}
                        className="flex items-center justify-between rounded-xl bg-[#f6f4f0] px-4 py-3 text-xs"
                      >
                        <div>
                          <div className="font-semibold text-[#2e2e2e]">{c.city}</div>
                          <div className="text-[11px] text-[#62605b]">{c.orders} order(s)</div>
                        </div>
                        <div className="font-semibold text-[#345837]">{formatPKR(c.revenue)}</div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>

            {/* Recent Orders Snapshot */}
            <div className="rounded-[24px] border border-[#dedcd6] bg-white p-6">
              <div className="flex items-center justify-between">
                <h2 className="font-editorial text-2xl font-medium text-[#2e2e2e]">
                  Latest COD Orders
                </h2>
                <button
                  type="button"
                  onClick={() => setTab('orders')}
                  className="cursor-pointer rounded-full border border-[#dedcd6] px-4 py-1.5 text-xs font-medium text-[#2e2e2e] hover:border-[#2e2e2e]"
                >
                  Open Orders Manager
                </button>
              </div>

              <div className="mt-4 divide-y divide-[#dedcd6]/70">
                {orders.slice(0, 5).map((ord) => {
                  const meta = ORDER_STATUS_META[ord.status];
                  return (
                    <div
                      key={ord.id}
                      className="flex flex-wrap items-center justify-between gap-3 py-3.5 text-xs"
                    >
                      <div>
                        <span className="font-mono font-bold text-[#2e2e2e]">
                          {ord.orderNumber}
                        </span>
                        <span className="mx-2 text-[#dedcd6]">·</span>
                        <span className="font-medium text-[#2e2e2e]">{ord.customerName}</span>
                        <span className="ml-2 text-[#62605b]">({ord.city})</span>
                      </div>
                      <div className="flex items-center gap-3">
                        <span className="text-[#62605b]">{formatDateShort(ord.createdAt)}</span>
                        <span className="font-semibold text-[#2e2e2e]">{formatPKR(ord.total)}</span>
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-[10px] font-semibold ${meta.bg} ${meta.text}`}
                        >
                          {meta.label}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {tab === 'orders' && <OrdersManager orders={orders} />}
        {tab === 'customers' && <CustomersManager customers={customers} />}
        {tab === 'products' && <ProductsManager products={products} />}
        {tab === 'settings' && <SettingsManager settings={settings} />}
        </div>
      </main>
    </div>
  );
};

export default AdminPage;
