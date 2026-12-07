import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Banknote,
  Clock,
  FileText,
  LayoutDashboard,
  Lock,
  LogOut,
  Package,
  Settings,
  ShieldCheck,
  ShoppingBag,
  Store,
  Tag,
  TrendingUp,
  Users,
} from 'lucide-react';
import { Coupon, CustomerNoteRecord, DashboardUser, Order, Product, StoreSettings, TeamRole } from '../types';
import {
  AdminUser,
  deriveCustomers,
  signInAdmin,
  signOutAdmin,
  subscribeAdminAuth,
  subscribeCoupons,
  subscribeCustomerNotes,
  subscribeDashboardUsers,
  subscribeOrders,
} from '../lib/dataService';
import { isFirebaseConfigured } from '../lib/firebase';
import { formatDateShort, formatPKR, ORDER_STATUS_FLOW, ORDER_STATUS_META } from '../lib/format';
import { openBatchCodSlipsPdf } from '../lib/slipPrinter';
import { BrandLogo } from '../components/BrandLogo';
import { OrdersManager } from '../components/admin/OrdersManager';
import { CustomersManager } from '../components/admin/CustomersManager';
import { ProductsManager } from '../components/admin/ProductsManager';
import { CouponsManager } from '../components/admin/CouponsManager';
import { UsersManager } from '../components/admin/UsersManager';
import { SettingsManager } from '../components/admin/SettingsManager';

interface AdminPageProps {
  products: Product[];
  settings: StoreSettings;
  onBackToStore: () => void;
}

type AdminTab = 'overview' | 'orders' | 'coupons' | 'customers' | 'products' | 'users' | 'settings';

const ROLE_ALLOWED_TABS: Record<TeamRole, AdminTab[]> = {
  owner: ['overview', 'orders', 'coupons', 'customers', 'products', 'users', 'settings'],
  manager: ['overview', 'orders', 'coupons', 'customers', 'products'],
  staff: ['overview', 'orders', 'customers'],
};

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
  const [coupons, setCoupons] = useState<Coupon[]>([]);
  const [customerNotes, setCustomerNotes] = useState<Record<string, CustomerNoteRecord>>({});
  const [dashboardUsers, setDashboardUsers] = useState<DashboardUser[]>([]);
  const [usersRulesNeeded, setUsersRulesNeeded] = useState(false);

  useEffect(() => {
    return subscribeAdminAuth(
      (u) => {
        setUser(u);
        setAuthReady(true);
      },
      (deniedReason) => {
        setAuthError(deniedReason);
      }
    );
  }, []);

  useEffect(() => {
    if (!user) return;
    const unsubOrders = subscribeOrders(setOrders);
    const unsubCoupons = subscribeCoupons(setCoupons);
    const unsubNotes = subscribeCustomerNotes(setCustomerNotes);
    const unsubUsers = subscribeDashboardUsers(setDashboardUsers, setUsersRulesNeeded);
    return () => {
      unsubOrders();
      unsubCoupons();
      unsubNotes();
      unsubUsers();
    };
  }, [user]);

  useEffect(() => {
    if (!user) return;
    const allowed = ROLE_ALLOWED_TABS[user.role] || ROLE_ALLOWED_TABS.owner;
    if (!allowed.includes(tab)) {
      setTab('overview');
    }
  }, [user, tab]);

  const customers = useMemo(() => deriveCustomers(orders, customerNotes), [orders, customerNotes]);

  const metrics = useMemo(() => {
    const activeOrders = orders.filter((o) => o.status !== 'cancelled' && o.status !== 'returned');
    const totalRevenue = activeOrders.reduce((s, o) => s + o.total, 0);
    const deliveredRevenue = orders
      .filter((o) => o.status === 'delivered')
      .reduce((s, o) => s + o.total, 0);
    const pendingOrders = orders.filter((o) => o.status === 'pending');
    const readyToPrintOrders = orders.filter(
      (o) => o.status === 'confirmed' || o.status === 'packed'
    );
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
      readyToPrintOrders,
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

  const switchTab = (next: AdminTab) => {
    setTab(next);
    window.scrollTo({ top: 0 });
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
      <div className="flex min-h-[100dvh] flex-col items-center justify-center bg-[#f6f4f0] px-4 py-10">
        <div className="w-full max-w-md rounded-[28px] border border-[#dedcd6] bg-white p-6 shadow-sm sm:rounded-[32px] sm:p-10">
          <div className="flex flex-col items-center text-center">
            <BrandLogo variant="dark" className="h-6 w-auto sm:h-7" />
            <span className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-[#efede7] px-3 py-1 text-[10px] font-semibold tracking-[0.14em] text-[#345837] uppercase">
              <Lock className="h-3 w-3" />
              Store Operations Portal
            </span>
            <h1 className="mt-3 font-editorial text-3xl font-medium text-[#2e2e2e]">
              Admin Sign In
            </h1>
            <p className="mt-1 text-xs text-[#62605b]">
              Manage COD orders, customers, and your crockery catalog.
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
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="admin@zarmall.digital"
                className="w-full rounded-xl border border-[#dedcd6] bg-[#f6f4f0] px-4 py-3 text-base outline-none focus:border-[#345837] focus:bg-white sm:text-sm"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold tracking-[0.08em] uppercase">
                Password
              </label>
              <input
                type="password"
                required
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full rounded-xl border border-[#dedcd6] bg-[#f6f4f0] px-4 py-3 text-base outline-none focus:border-[#345837] focus:bg-white sm:text-sm"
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
              className="min-h-[48px] w-full cursor-pointer rounded-full bg-[#345837] py-3.5 text-sm font-medium text-[#f6f4f0] transition hover:bg-[#2a472c] disabled:opacity-50"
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

  // ===== AUTHENTICATED ADMIN SHELL (MOBILE APP BAR + DESKTOP SIDEBAR) =====
  const allowedTabs = ROLE_ALLOWED_TABS[user.role] || ROLE_ALLOWED_TABS.owner;

  const ALL_NAV_ITEMS: { id: AdminTab; label: string; shortLabel: string; icon: React.ReactNode; badge?: number }[] = [
    {
      id: 'overview',
      label: 'Overview',
      shortLabel: 'Home',
      icon: <LayoutDashboard className="h-4 w-4" />,
    },
    {
      id: 'orders',
      label: 'Orders',
      shortLabel: 'Orders',
      icon: <ShoppingBag className="h-4 w-4" />,
      badge: metrics.pendingCount > 0 ? metrics.pendingCount : undefined,
    },
    {
      id: 'coupons',
      label: 'Coupons & Commissions',
      shortLabel: 'Coupons',
      icon: <Tag className="h-4 w-4" />,
    },
    {
      id: 'customers',
      label: 'Customers',
      shortLabel: 'CRM',
      icon: <Users className="h-4 w-4" />,
    },
    {
      id: 'products',
      label: 'Products',
      shortLabel: 'Items',
      icon: <Package className="h-4 w-4" />,
    },
    {
      id: 'users',
      label: 'Team Users',
      shortLabel: 'Team',
      icon: <ShieldCheck className="h-4 w-4" />,
    },
    {
      id: 'settings',
      label: 'Settings',
      shortLabel: 'Settings',
      icon: <Settings className="h-4 w-4" />,
    },
  ];

  const NAV_ITEMS = ALL_NAV_ITEMS.filter((item) => allowedTabs.includes(item.id));

  // Clean bottom bar on mobile (Team Users & Settings sit right in the mobile top bar)
  const MOBILE_BOTTOM_NAV = NAV_ITEMS.filter((i) => i.id !== 'settings' && i.id !== 'users');

  return (
    <div className="min-h-screen overflow-x-clip bg-[#f6f4f0] text-[#2e2e2e] lg:flex">
      {/* Mobile Sticky Frosted-Glass Top Bar */}
      <header className="glass-navbar sticky top-0 z-40 flex items-center justify-between gap-2 px-3.5 py-2.5 lg:hidden">
        <div className="flex items-center gap-2">
          <BrandLogo variant="dark" className="h-[19px] w-auto" />
          <span className="rounded-full bg-[#e8f2ea] px-2 py-0.5 text-[10px] font-semibold text-[#345837] uppercase">
            {user.role}
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          {allowedTabs.includes('users') && (
            <button
              type="button"
              onClick={() => switchTab('users')}
              aria-label="Team users"
              className={`inline-flex h-[34px] w-[34px] cursor-pointer items-center justify-center rounded-full border ${
                tab === 'users'
                  ? 'border-[#345837] bg-[#345837] text-white'
                  : 'border-white/70 bg-white/60 text-[#2e2e2e]'
              }`}
            >
              <ShieldCheck className="h-3.5 w-3.5" />
            </button>
          )}
          {allowedTabs.includes('settings') && (
            <button
              type="button"
              onClick={() => switchTab('settings')}
              aria-label="Store settings"
              className={`inline-flex h-[34px] w-[34px] cursor-pointer items-center justify-center rounded-full border ${
                tab === 'settings'
                  ? 'border-[#345837] bg-[#345837] text-white'
                  : 'border-white/70 bg-white/60 text-[#2e2e2e]'
              }`}
            >
              <Settings className="h-3.5 w-3.5" />
            </button>
          )}
          <button
            type="button"
            onClick={onBackToStore}
            className="inline-flex min-h-[34px] cursor-pointer items-center gap-1 rounded-full border border-white/70 bg-white/60 px-2.5 py-1 text-[11px] font-medium text-[#2e2e2e]"
          >
            <Store className="h-3.5 w-3.5 text-[#345837]" />
            Store
          </button>
          <button
            type="button"
            onClick={() => signOutAdmin()}
            aria-label="Sign out"
            className="inline-flex h-[34px] w-[34px] cursor-pointer items-center justify-center rounded-full border border-white/70 bg-white/60 text-[#8a322d]"
          >
            <LogOut className="h-3.5 w-3.5" />
          </button>
        </div>
      </header>

      {/* Desktop Dark Charcoal Sidebar */}
      <aside className="hidden flex-col justify-between bg-[#2e2e2e] px-5 py-6 text-[#dedcd6] lg:sticky lg:top-0 lg:flex lg:h-screen lg:w-64 lg:shrink-0">
        <div>
          <div className="flex items-center justify-between gap-2">
            <BrandLogo variant="light" className="h-5 w-auto" />
            <span className="rounded-full bg-white/10 px-2 py-0.5 text-[10px] font-semibold text-[#9fe0a6] uppercase">
              {user.mode === 'firebase' ? 'Live' : 'Demo'}
            </span>
          </div>

          <nav className="mt-8 flex flex-col gap-1.5">
            {NAV_ITEMS.map((item) => {
              const active = tab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => switchTab(item.id)}
                  className={`flex cursor-pointer items-center justify-between gap-3 rounded-xl px-3.5 py-2.5 text-xs font-medium transition ${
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

        <div className="mt-6 space-y-2 border-t border-white/10 pt-5">
          <div className="px-2">
            <div className="flex items-center justify-between gap-2">
              <span className="truncate text-xs font-semibold text-white">{user.name}</span>
              <span className="shrink-0 rounded-full bg-[#345837] px-2 py-0.5 text-[9px] font-semibold text-[#f6f4f0] uppercase">
                {user.role}
              </span>
            </div>
            <div className="mt-0.5 truncate text-[11px] text-[#dedcd6]/60">{user.email}</div>
          </div>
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

      {/* Main Content Workspace (Bottom Safe Padding for Mobile Tab Bar) */}
      <main className="flex-1 px-3.5 pt-4 pb-24 sm:px-6 sm:pt-6 lg:px-10 lg:py-9">
        <div className="mx-auto max-w-6xl">
          {/* OVERVIEW TAB */}
          {tab === 'overview' && (
            <div className="space-y-5 sm:space-y-6">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
                <div>
                  <h1 className="font-editorial text-3xl font-medium text-[#2e2e2e] sm:text-4xl">
                    Store Overview
                  </h1>
                  <p className="text-xs text-[#62605b]">
                    Real-time COD revenue, fulfillment pipeline, and quick batch dispatch.
                  </p>
                </div>

                {/* Quick 1-Tap Batch Slips Shortcut */}
                {metrics.readyToPrintOrders.length > 0 && (
                  <button
                    type="button"
                    onClick={() =>
                      openBatchCodSlipsPdf(metrics.readyToPrintOrders, 'two-per-a4')
                    }
                    className="inline-flex min-h-[40px] cursor-pointer items-center justify-center gap-2 self-start rounded-full bg-[#345837] px-4 py-2 text-xs font-semibold text-[#f6f4f0] hover:bg-[#2a472c]"
                  >
                    <FileText className="h-3.5 w-3.5 text-[#9fe0a6]" />
                    Print Ready Slips ({metrics.readyToPrintOrders.length})
                  </button>
                )}
              </div>

              {/* Compact 2x2 Mobile KPI Grid -> 4-Column Desktop */}
              <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
                <div className="rounded-[20px] border border-[#dedcd6] bg-white p-4 sm:rounded-[24px] sm:p-5">
                  <div className="flex items-center justify-between text-[11px] text-[#62605b] sm:text-xs">
                    <span>Active COD</span>
                    <Banknote className="h-4 w-4 text-[#345837]" />
                  </div>
                  <div className="mt-2 text-lg font-bold text-[#2e2e2e] sm:mt-3 sm:text-2xl">
                    {formatPKR(metrics.totalRevenue)}
                  </div>
                  <div className="mt-1 truncate text-[10px] text-[#3a8241] sm:text-[11px]">
                    {formatPKR(metrics.deliveredRevenue)} delivered
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => switchTab('orders')}
                  className="cursor-pointer rounded-[20px] border border-[#dedcd6] bg-white p-4 text-left transition hover:border-[#345837] sm:rounded-[24px] sm:p-5"
                >
                  <div className="flex items-center justify-between text-[11px] text-[#62605b] sm:text-xs">
                    <span>Pending</span>
                    <Clock className="h-4 w-4 text-[#c49231]" />
                  </div>
                  <div className="mt-2 text-lg font-bold text-[#2e2e2e] sm:mt-3 sm:text-2xl">
                    {metrics.pendingCount} Order{metrics.pendingCount === 1 ? '' : 's'}
                  </div>
                  <div className="mt-1 truncate text-[10px] text-[#876424] sm:text-[11px]">
                    {formatPKR(metrics.pendingValue)} to confirm
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => switchTab('customers')}
                  className="cursor-pointer rounded-[20px] border border-[#dedcd6] bg-white p-4 text-left transition hover:border-[#345837] sm:rounded-[24px] sm:p-5"
                >
                  <div className="flex items-center justify-between text-[11px] text-[#62605b] sm:text-xs">
                    <span>Customers</span>
                    <Users className="h-4 w-4 text-[#345837]" />
                  </div>
                  <div className="mt-2 text-lg font-bold text-[#2e2e2e] sm:mt-3 sm:text-2xl">
                    {metrics.totalCustomers}
                  </div>
                  <div className="mt-1 truncate text-[10px] text-[#62605b] sm:text-[11px]">
                    {metrics.repeatCustomers} repeat buyer(s)
                  </div>
                </button>

                <div className="rounded-[20px] border border-[#dedcd6] bg-white p-4 sm:rounded-[24px] sm:p-5">
                  <div className="flex items-center justify-between text-[11px] text-[#62605b] sm:text-xs">
                    <span>Avg. Order</span>
                    <TrendingUp className="h-4 w-4 text-[#40ad4b]" />
                  </div>
                  <div className="mt-2 text-lg font-bold text-[#2e2e2e] sm:mt-3 sm:text-2xl">
                    {formatPKR(metrics.avgOrder)}
                  </div>
                  <div className="mt-1 truncate text-[10px] text-[#62605b] sm:text-[11px]">
                    {products.filter((p) => p.inStock).length}/{products.length} in stock
                  </div>
                </div>
              </div>

              {/* Pipeline & Top Cities */}
              <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 lg:gap-6">
                <div className="rounded-[22px] border border-[#dedcd6] bg-white p-4 sm:rounded-[24px] sm:p-6 lg:col-span-7">
                  <div className="flex items-center justify-between">
                    <h2 className="font-editorial text-2xl font-medium text-[#2e2e2e]">
                      Fulfillment Pipeline
                    </h2>
                    <button
                      type="button"
                      onClick={() => switchTab('orders')}
                      className="cursor-pointer text-xs font-medium text-[#345837] hover:underline"
                    >
                      All orders →
                    </button>
                  </div>

                  <div className="mt-4 space-y-3">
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

                <div className="rounded-[22px] border border-[#dedcd6] bg-white p-4 sm:rounded-[24px] sm:p-6 lg:col-span-5">
                  <h2 className="font-editorial text-2xl font-medium text-[#2e2e2e]">
                    Top Cities (PKR)
                  </h2>
                  <div className="mt-4 space-y-2.5">
                    {metrics.topCities.length === 0 ? (
                      <p className="text-xs text-[#62605b]">No orders yet.</p>
                    ) : (
                      metrics.topCities.map((c) => (
                        <div
                          key={c.city}
                          className="flex items-center justify-between rounded-xl bg-[#f6f4f0] px-3.5 py-2.5 text-xs"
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
              <div className="rounded-[22px] border border-[#dedcd6] bg-white p-4 sm:rounded-[24px] sm:p-6">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="font-editorial text-2xl font-medium text-[#2e2e2e]">
                    Latest COD Orders
                  </h2>
                  <button
                    type="button"
                    onClick={() => switchTab('orders')}
                    className="cursor-pointer rounded-full border border-[#dedcd6] px-3.5 py-1.5 text-xs font-medium text-[#2e2e2e] hover:border-[#2e2e2e]"
                  >
                    Manage All
                  </button>
                </div>

                <div className="mt-3 divide-y divide-[#dedcd6]/70">
                  {orders.slice(0, 5).map((ord) => {
                    const meta = ORDER_STATUS_META[ord.status];
                    const thumbs = ord.items.slice(0, 3);
                    const extraCount = ord.items.length - thumbs.length;
                    return (
                      <div
                        key={ord.id}
                        onClick={() => switchTab('orders')}
                        className="flex cursor-pointer flex-wrap items-center justify-between gap-2.5 py-3 text-xs"
                      >
                        <div className="flex min-w-0 items-center gap-3">
                          <div className="flex shrink-0 -space-x-2">
                            {thumbs.map((item, i) =>
                              item.image ? (
                                <img
                                  key={i}
                                  src={item.image}
                                  alt={item.name}
                                  loading="lazy"
                                  className="h-10 w-10 rounded-lg border-2 border-white bg-[#dedcd6] object-cover shadow-sm"
                                />
                              ) : null
                            )}
                            {extraCount > 0 && (
                              <span className="flex h-10 w-10 items-center justify-center rounded-lg border-2 border-white bg-[#efede7] text-[10px] font-bold text-[#2e2e2e]">
                                +{extraCount}
                              </span>
                            )}
                          </div>
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              <span className="font-mono font-bold text-[#2e2e2e]">
                                {ord.orderNumber}
                              </span>
                              <span className="text-[#dedcd6]">·</span>
                              <span className="truncate font-medium text-[#2e2e2e]">
                                {ord.customerName}
                              </span>
                            </div>
                            <div className="mt-0.5 text-[11px] text-[#62605b]">
                              {ord.city} · {formatDateShort(ord.createdAt)}
                            </div>
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="font-semibold text-[#2e2e2e]">
                            {formatPKR(ord.total)}
                          </span>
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
          {tab === 'coupons' && allowedTabs.includes('coupons') && (
            <CouponsManager coupons={coupons} orders={orders} />
          )}
          {tab === 'customers' && <CustomersManager customers={customers} />}
          {tab === 'products' && allowedTabs.includes('products') && (
            <ProductsManager products={products} />
          )}
          {tab === 'users' && allowedTabs.includes('users') && (
            <UsersManager
              currentUser={user}
              users={dashboardUsers}
              rulesNeeded={usersRulesNeeded}
            />
          )}
          {tab === 'settings' && allowedTabs.includes('settings') && (
            <SettingsManager settings={settings} onOpenUsers={() => switchTab('users')} />
          )}
        </div>
      </main>

      {/* Mobile Native-Style Fixed Frosted-Glass Bottom App Navigation */}
      <nav
        aria-label="Admin navigation"
        className={`glass-navbar fixed right-0 bottom-0 left-0 z-40 grid border-t border-white/60 border-b-0 px-1 pt-1.5 pb-[max(0.45rem,env(safe-area-inset-bottom))] lg:hidden ${
          MOBILE_BOTTOM_NAV.length === 3 ? 'grid-cols-3' : 'grid-cols-5'
        }`}
      >
        {MOBILE_BOTTOM_NAV.map((item) => {
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => switchTab(item.id)}
              className={`relative flex min-h-[48px] cursor-pointer flex-col items-center justify-center gap-1 rounded-xl transition ${
                active ? 'text-[#345837]' : 'text-[#62605b]'
              }`}
            >
              <span
                className={`relative flex h-7 w-11 items-center justify-center rounded-full transition ${
                  active ? 'bg-[#345837]/15' : ''
                }`}
              >
                {item.icon}
                {item.badge !== undefined && (
                  <span className="absolute -top-0.5 right-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#40ad4b] px-1 text-[9px] font-bold text-white">
                    {item.badge}
                  </span>
                )}
              </span>
              <span className={`text-[10px] ${active ? 'font-semibold' : 'font-medium'}`}>
                {item.shortLabel}
              </span>
            </button>
          );
        })}
      </nav>
    </div>
  );
};

export default AdminPage;
