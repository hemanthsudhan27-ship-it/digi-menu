'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  LayoutDashboard,
  UtensilsCrossed,
  ClipboardList,
  Receipt,
  QrCode,
  Bell,
  X,
  LogOut,
  LogIn,
  Store,
  Users,
  ShoppingBag,
  ShieldAlert,
} from 'lucide-react';
import { getSocket } from '@/lib/socket';
import { getAdminProfile, getAuthToken, logoutAdmin } from '@/lib/api';
import type { AdminUser, WaiterCallAlert } from '@/types';

const allNavItems = [
  { href: '/admin', label: 'Dashboard', icon: LayoutDashboard, roles: ['admin'] },
  { href: '/admin/menu', label: 'Menu', icon: UtensilsCrossed, roles: ['admin', 'kitchen', 'server', 'staff'] },
  { href: '/admin/orders', label: 'Live Orders', icon: ClipboardList, roles: ['admin', 'kitchen', 'server', 'staff'] },
  { href: '/admin/take-order', label: 'Take Order', icon: ShoppingBag, roles: ['admin', 'server'] },
  { href: '/admin/billing', label: 'Billing', icon: Receipt, roles: ['admin'] },
  { href: '/admin/qr', label: 'Tables & QR', icon: QrCode, roles: ['admin'] },
  { href: '/admin/staff', label: 'Staff', icon: Users, roles: ['admin'] },
];

interface AdminToast {
  id: string;
  title: string;
  subtitle: string;
  type: 'order' | 'ready' | 'waiter';
}

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const isLoginPage = pathname === '/admin/login';

  const [toasts, setToasts] = useState<AdminToast[]>([]);
  const [socketConnected, setSocketConnected] = useState(false);
  const [adminUser, setAdminUser] = useState<AdminUser | null>(null);
  const [hasToken, setHasToken] = useState(false);
  const [profileLoaded, setProfileLoaded] = useState(false);

  useEffect(() => {
    if (isLoginPage) return;

    let active = true;
    const token = getAuthToken();

    getAdminProfile()
      .then((user) => {
        if (active) {
          setAdminUser(user);
          setHasToken(Boolean(token));
        }
      })
      .catch(() => {
        if (active) {
          setAdminUser(null);
          setHasToken(false);
        }
      })
      .finally(() => {
        if (active) setProfileLoaded(true);
      });

    return () => {
      active = false;
    };
  }, [isLoginPage, pathname]);

  const currentRole = adminUser?.role || 'admin';

  useEffect(() => {
    if (isLoginPage) return;

    const socket = getSocket();
    const storeId = adminUser?.storeId || adminUser?.store?.id;

    const joinAdmin = () => {
      setSocketConnected(true);
      socket.emit('join_admin', { storeId: storeId || undefined, role: currentRole });
    };

    const onDisconnect = () => {
      setSocketConnected(false);
    };

    if (socket.connected) {
      joinAdmin();
    }

    socket.on('connect', joinAdmin);
    socket.on('disconnect', onDisconnect);

    const pushToast = (toast: AdminToast, durationMs = 7000) => {
      setToasts((prev) => [toast, ...prev.slice(0, 3)]);
      setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== toast.id));
      }, durationMs);
    };

    // Kitchen & Owner get incoming new order alerts
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const onNewOrder = (order: any) => {
      if (!['admin', 'kitchen', 'staff'].includes(currentRole)) return;
      const tableNo = order?.table?.tableNo ?? order?.tableId ?? '?';
      pushToast(
        {
          id: `order-${Date.now()}-${Math.random()}`,
          title: `🆕 New Order ${order?.orderNumber || ''}`,
          subtitle: `Table ${tableNo} • ${order?.items?.length || 0} item(s)`,
          type: 'order',
        },
        6000
      );
    };

    // Servers & Owner get high-priority notification when kitchen flags order READY
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const onOrderReady = (order: any) => {
      if (!['admin', 'server', 'staff'].includes(currentRole)) return;
      const tableNo = order?.table?.tableNo ?? order?.tableId ?? '?';
      pushToast(
        {
          id: `ready-${Date.now()}-${Math.random()}`,
          title: `🍽️ Order READY to Serve!`,
          subtitle: `${order?.orderNumber || ''} • Table ${tableNo} is prepared`,
          type: 'ready',
        },
        9000
      );
    };

    // Servers & Owner get customer waiter assistance calls
    const onWaiterCalled = (alert: WaiterCallAlert) => {
      if (!['admin', 'server', 'staff'].includes(currentRole)) return;
      pushToast(
        {
          id: `waiter-${Date.now()}-${Math.random()}`,
          title: `🛎️ Table ${alert.tableId} Assistance`,
          subtitle: alert.reason,
          type: 'waiter',
        },
        8000
      );
    };

    socket.on('new_order', onNewOrder);
    socket.on('order_ready', onOrderReady);
    socket.on('waiter_called', onWaiterCalled);

    return () => {
      socket.off('connect', joinAdmin);
      socket.off('disconnect', onDisconnect);
      socket.off('new_order', onNewOrder);
      socket.off('order_ready', onOrderReady);
      socket.off('waiter_called', onWaiterCalled);
    };
  }, [isLoginPage, adminUser?.storeId, adminUser?.store?.id, currentRole]);

  if (isLoginPage) {
    return <>{children}</>;
  }

  const visibleNavItems = allNavItems.filter((item) => item.roles.includes(currentRole));

  const isRouteAllowed = () => {
    const matched = allNavItems.find((item) =>
      item.href === '/admin' ? pathname === '/admin' : pathname.startsWith(item.href)
    );
    if (!matched) return true;
    return matched.roles.includes(currentRole);
  };

  const handleLogout = () => {
    logoutAdmin();
    setAdminUser(null);
    setHasToken(false);
    router.push('/admin/login');
  };

  const toastStyles: Record<AdminToast['type'], string> = {
    order: 'bg-gray-900 border-orange-500',
    ready: 'bg-green-600 border-green-400',
    waiter: 'bg-orange-600 border-orange-400',
  };

  return (
    <div className="flex h-screen bg-gray-100 font-sans">
      {/* Live Role-Targeted Toast Alerts */}
      {toasts.length > 0 && (
        <div className="fixed top-4 right-4 z-50 space-y-2 max-w-xs w-full print:hidden">
          {toasts.map((toast) => (
            <div
              key={toast.id}
              className={`rounded-xl shadow-lg p-3.5 text-white flex items-start justify-between gap-2 border ${toastStyles[toast.type]}`}
            >
              <div className="flex items-start gap-2.5">
                <Bell size={16} className="mt-0.5 flex-shrink-0 animate-bounce" />
                <div>
                  <p className="text-xs font-bold">{toast.title}</p>
                  <p className="text-[11px] opacity-95">{toast.subtitle}</p>
                </div>
              </div>
              <button
                onClick={() => setToasts((prev) => prev.filter((t) => t.id !== toast.id))}
                className="opacity-70 hover:opacity-100"
              >
                <X size={14} />
              </button>
            </div>
          ))}
        </div>
      )}

      {/* Sidebar */}
      <aside className="w-64 flex-shrink-0 bg-gray-900 text-white flex flex-col print:hidden">
        <div className="px-6 py-5 border-b border-gray-700">
          <h1 className="text-xl font-bold text-white tracking-tight">☕ DigiMenu</h1>
          <div className="flex items-center gap-2 mt-1">
            <span
              className={`w-2 h-2 rounded-full ${
                socketConnected ? 'bg-green-400 animate-pulse' : 'bg-gray-500'
              }`}
            />
            <p className="text-xs text-gray-400">
              {socketConnected ? 'Live Sync Connected' : 'Store Portal'}
            </p>
          </div>
          {adminUser?.store && (
            <div className="mt-3 bg-gray-800/90 rounded-lg px-3 py-2 border border-gray-700">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-orange-400 truncate">
                <Store size={13} className="flex-shrink-0" />
                <span className="truncate">{adminUser.store.name}</span>
              </div>
              <p className="text-[11px] text-gray-300 truncate mt-0.5">
                {adminUser.name} • <span className="uppercase text-orange-300 font-bold">{adminUser.role}</span>
              </p>
            </div>
          )}
        </div>

        {/* Role-Filtered Navigation */}
        <nav className="flex-1 px-3 py-4 space-y-1">
          {visibleNavItems.map(({ href, label, icon: Icon }) => {
            const isActive =
              href === '/admin' ? pathname === '/admin' : pathname.startsWith(href);
            return (
              <Link
                key={href}
                href={href}
                className={`flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors
                  ${isActive
                    ? 'bg-orange-500 text-white'
                    : 'text-gray-300 hover:bg-gray-800 hover:text-white'
                  }`}
              >
                <Icon size={18} />
                {label}
              </Link>
            );
          })}
        </nav>

        {/* Footer / Auth Switch */}
        <div className="px-4 py-4 border-t border-gray-700 space-y-2">
          {hasToken ? (
            <button
              onClick={handleLogout}
              className="w-full flex items-center justify-center gap-2 text-xs font-semibold bg-gray-800 hover:bg-gray-700 text-gray-200 py-2 rounded-lg transition-colors"
            >
              <LogOut size={14} /> Sign Out / Switch User
            </button>
          ) : (
            <Link
              href="/admin/login"
              className="w-full flex items-center justify-center gap-2 text-xs font-semibold bg-gray-800 hover:bg-gray-700 text-orange-300 py-2 rounded-lg transition-colors"
            >
              <LogIn size={14} /> Staff / Owner Sign In
            </Link>
          )}
          <p className="text-[11px] text-gray-500 text-center">Cafe QR Menu v1.0</p>
        </div>
      </aside>

      {/* Main Content with Role Route Guard */}
      <main className="flex-1 overflow-auto">
        <div className="p-6 max-w-7xl mx-auto">
          {profileLoaded && !isRouteAllowed() ? (
            <div className="bg-white rounded-2xl shadow-sm border border-red-200 p-8 max-w-md mx-auto mt-16 text-center">
              <ShieldAlert size={44} className="text-red-500 mx-auto mb-3" />
              <h2 className="text-lg font-bold text-gray-900">Access Restricted</h2>
              <p className="text-xs text-gray-500 mt-1">
                Your role (<strong className="uppercase">{currentRole}</strong>) does not have permission to view this page.
              </p>
              <Link
                href="/admin/orders"
                className="mt-5 inline-flex items-center justify-center bg-orange-500 hover:bg-orange-600 text-white text-xs font-semibold px-5 py-2.5 rounded-lg"
              >
                Go to Live Orders
              </Link>
            </div>
          ) : (
            children
          )}
        </div>
      </main>
    </div>
  );
}
