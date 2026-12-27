'use client';

import { useState, useEffect, useMemo } from 'react';
import Link from 'next/link';
import { getAdminProfile } from '@/lib/api';
import { useStoreNotifications } from '@/components/notifications/NotificationContext';
import type { StoreNotification } from '@/types';
import { timeAgo } from '@/lib/utils';
import {
  Bell,
  CheckCheck,
  CheckCircle2,
  RefreshCw,
  ShoppingBag,
  Receipt,
  Utensils,
  Loader2,
  AlertCircle,
  ExternalLink,
} from 'lucide-react';

type NotificationFilter = 'all' | 'customer_requests' | 'orders' | 'ready' | 'unread';

function getNotificationBadgeMeta(type: StoreNotification['type']) {
  switch (type) {
    case 'waiter_call':
      return {
        label: 'Waiter Request',
        icon: Bell,
        iconBg: 'bg-orange-100 text-orange-600',
        pillClass: 'bg-orange-100 text-orange-800',
      };
    case 'bill_request':
      return {
        label: 'Bill Request',
        icon: Receipt,
        iconBg: 'bg-emerald-100 text-emerald-700',
        pillClass: 'bg-emerald-100 text-emerald-800',
      };
    case 'order_ready':
      return {
        label: 'Order Ready',
        icon: Utensils,
        iconBg: 'bg-purple-100 text-purple-700',
        pillClass: 'bg-purple-100 text-purple-800',
      };
    case 'new_order':
    default:
      return {
        label: 'Customer Order',
        icon: ShoppingBag,
        iconBg: 'bg-blue-100 text-blue-700',
        pillClass: 'bg-blue-100 text-blue-800',
      };
  }
}

export default function AdminNotificationsPage() {
  const {
    notifications,
    unreadCount,
    loading,
    error,
    refresh,
    markRead,
    markAllRead,
  } = useStoreNotifications();

  const [filter, setFilter] = useState<NotificationFilter>('all');
  const [userRole, setUserRole] = useState<string>('admin');
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => {
    let active = true;
    getAdminProfile()
      .then((user) => {
        if (active && user?.role) setUserRole(user.role);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const stats = useMemo(() => {
    const customerRequests = notifications.filter(
      (n) => n.type === 'waiter_call' || n.type === 'bill_request'
    ).length;
    const customerOrders = notifications.filter((n) => n.type === 'new_order').length;
    return {
      total: notifications.length,
      customerRequests,
      customerOrders,
      unread: unreadCount,
    };
  }, [notifications, unreadCount]);

  const filtered = useMemo(() => {
    return notifications.filter((n) => {
      if (filter === 'customer_requests') {
        return n.type === 'waiter_call' || n.type === 'bill_request';
      }
      if (filter === 'orders') {
        return n.type === 'new_order';
      }
      if (filter === 'ready') {
        return n.type === 'order_ready';
      }
      if (filter === 'unread') {
        return !n.read;
      }
      return true;
    });
  }, [notifications, filter]);

  const handleManualRefresh = async () => {
    setRefreshing(true);
    await refresh();
    setRefreshing(false);
  };

  return (
    <div>
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6">
        <div>
          <div className="flex items-center gap-2.5 flex-wrap">
            <h2 className="text-xl sm:text-2xl font-bold text-gray-800">Notifications</h2>
            {unreadCount > 0 ? (
              <span className="px-2.5 py-0.5 rounded-full bg-orange-500 text-white text-xs font-bold">
                {unreadCount} unread
              </span>
            ) : (
              <span className="px-2.5 py-0.5 rounded-full bg-green-100 text-green-700 text-xs font-bold">
                All caught up
              </span>
            )}
          </div>
          <p className="text-sm text-gray-500 mt-0.5">
            Live customer assistance calls, bill requests, new table orders, and kitchen alerts.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {unreadCount > 0 && (
            <button
              type="button"
              onClick={() => markAllRead()}
              className="inline-flex items-center gap-1.5 text-xs font-semibold bg-orange-500 hover:bg-orange-600 text-white px-3.5 py-2 rounded-lg shadow-sm transition-colors"
            >
              <CheckCheck size={14} />
              Mark All Read
            </button>
          )}
          <button
            type="button"
            onClick={handleManualRefresh}
            className="inline-flex items-center gap-1.5 text-xs font-semibold bg-white border border-gray-200 hover:bg-gray-50 text-gray-700 px-3 py-2 rounded-lg shadow-sm"
          >
            <RefreshCw size={14} className={loading || refreshing ? 'animate-spin' : ''} />
            Refresh
          </button>
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-4">
          <p className="text-xs font-medium text-gray-500">Unread Alerts</p>
          <p className="text-2xl font-extrabold text-orange-600 mt-0.5">{stats.unread}</p>
        </div>
        <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-4">
          <p className="text-xs font-medium text-gray-500">Customer Requests</p>
          <p className="text-2xl font-extrabold text-gray-900 mt-0.5">{stats.customerRequests}</p>
        </div>
        <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-4">
          <p className="text-xs font-medium text-gray-500">Customer Orders</p>
          <p className="text-2xl font-extrabold text-blue-600 mt-0.5">{stats.customerOrders}</p>
        </div>
        <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-4">
          <p className="text-xs font-medium text-gray-500">Total Feed</p>
          <p className="text-2xl font-extrabold text-gray-800 mt-0.5">{stats.total}</p>
        </div>
      </div>

      {error && (
        <div className="bg-red-50 border border-red-200 text-red-700 rounded-xl p-4 mb-6 flex items-center justify-between text-sm">
          <span className="flex items-center gap-2">
            <AlertCircle size={16} /> {error}
          </span>
          <button onClick={handleManualRefresh} className="text-xs font-bold bg-red-600 text-white px-3 py-1.5 rounded-lg">
            Retry
          </button>
        </div>
      )}

      {/* Filter Pills */}
      <div className="flex flex-wrap items-center gap-2 mb-5">
        {(
          [
            { key: 'all', label: `All (${stats.total})` },
            { key: 'customer_requests', label: `Customer Requests (${stats.customerRequests})` },
            { key: 'orders', label: `New Orders (${stats.customerOrders})` },
            { key: 'ready', label: 'Ready Alerts' },
            { key: 'unread', label: `Unread (${stats.unread})` },
          ] as { key: NotificationFilter; label: string }[]
        ).map((tab) => (
          <button
            key={tab.key}
            type="button"
            onClick={() => setFilter(tab.key)}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors ${
              filter === tab.key
                ? 'bg-gray-900 text-white border-gray-900'
                : 'bg-white text-gray-600 border-gray-200 hover:bg-gray-50'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Feed */}
      {loading && notifications.length === 0 ? (
        <div className="text-center py-16 text-gray-400 flex flex-col items-center">
          <Loader2 size={30} className="animate-spin text-orange-500 mb-2" />
          <p className="text-sm">Loading store notifications...</p>
        </div>
      ) : filtered.length === 0 ? (
        <div className="bg-white rounded-2xl border border-gray-100 p-12 text-center text-gray-400">
          <Bell size={36} className="mx-auto mb-3 text-gray-300" />
          <p className="font-semibold text-gray-700">No notifications here</p>
          <p className="text-xs mt-1">
            Customer waiter calls, final bill requests, and new table orders appear here instantly.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((notif) => {
            const meta = getNotificationBadgeMeta(notif.type);
            const Icon = meta.icon;

            return (
              <div
                key={notif.id}
                className={`rounded-2xl border p-4 shadow-sm transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                  notif.read
                    ? 'bg-white border-gray-100'
                    : 'bg-orange-50/50 border-orange-200 ring-1 ring-orange-100'
                }`}
              >
                <div className="flex items-start gap-3 min-w-0">
                  <div className={`p-2.5 rounded-xl flex-shrink-0 ${meta.iconBg}`}>
                    <Icon size={18} />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${meta.pillClass}`}>
                        {meta.label}
                      </span>
                      {notif.tableNo && (
                        <span className="px-2 py-0.5 rounded-full bg-gray-900 text-white text-[11px] font-bold">
                          Table {notif.tableNo}
                        </span>
                      )}
                      {notif.orderNumber && (
                        <span className="font-mono text-[11px] text-gray-500 font-semibold">
                          {notif.orderNumber}
                        </span>
                      )}
                      {!notif.read && (
                        <span className="w-2 h-2 rounded-full bg-orange-500" title="Unread" />
                      )}
                    </div>

                    <h3 className="font-bold text-sm text-gray-900 mt-1 break-words">{notif.title}</h3>
                    {notif.message && (
                      <p className="text-xs text-gray-600 mt-0.5 break-words">{notif.message}</p>
                    )}

                    <div className="flex items-center gap-2 flex-wrap mt-1.5 text-[11px] text-gray-400">
                      <span>{timeAgo(new Date(notif.createdAt))}</span>
                      <span>•</span>
                      <span className="capitalize">{notif.source}</span>
                      {notif.resolved && notif.resolvedBy && (
                        <>
                          <span>•</span>
                          <span className="text-green-700 font-semibold">
                            Handled by {notif.resolvedBy}
                          </span>
                        </>
                      )}
                    </div>
                  </div>
                </div>

                <div className="flex items-center flex-wrap gap-2 sm:flex-shrink-0">
                  {(notif.type === 'new_order' || notif.type === 'order_ready') && (
                    <Link
                      href="/admin/orders"
                      className="inline-flex items-center gap-1 text-xs font-semibold bg-gray-100 hover:bg-gray-200 text-gray-700 px-3 py-2 rounded-lg transition-colors"
                    >
                      Live Orders <ExternalLink size={12} />
                    </Link>
                  )}
                  {notif.type === 'bill_request' && userRole === 'admin' && (
                    <Link
                      href="/admin/billing"
                      className="inline-flex items-center gap-1 text-xs font-semibold bg-emerald-50 hover:bg-emerald-100 text-emerald-700 px-3 py-2 rounded-lg transition-colors"
                    >
                      Billing <ExternalLink size={12} />
                    </Link>
                  )}

                  {!notif.read ? (
                    <button
                      type="button"
                      onClick={() => markRead(notif.id, true)}
                      className="inline-flex items-center gap-1 text-xs font-semibold bg-orange-500 hover:bg-orange-600 text-white px-3 py-2 rounded-lg transition-colors shadow-xs"
                    >
                      <CheckCircle2 size={13} />
                      Mark Handled
                    </button>
                  ) : (
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-green-700 bg-green-50 border border-green-200 px-2.5 py-1.5 rounded-lg">
                      <CheckCircle2 size={13} />
                      Done
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
