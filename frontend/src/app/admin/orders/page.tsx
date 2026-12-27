'use client';

import { useState, useEffect, useCallback, useSyncExternalStore } from 'react';
import Link from 'next/link';
import { fetchOrders, updateOrderStatus, normalizeOrder, getAdminProfile, upsertOrder } from '@/lib/api';
import { getSocket } from '@/lib/socket';
import type { Order, BackendOrderStatus } from '@/types';
import { formatCurrency, timeAgo } from '@/lib/utils';
import {
  ChevronRight,
  RefreshCw,
  Loader2,
  AlertCircle,
  CheckCircle,
  ShoppingBag,
  ChefHat,
  Utensils,
} from 'lucide-react';

const statusFlow: BackendOrderStatus[] = ['received', 'preparing', 'ready', 'served'];

const statusColors: Record<string, string> = {
  received: 'border-blue-400 bg-blue-50',
  preparing: 'border-yellow-400 bg-yellow-50',
  ready: 'border-purple-500 bg-purple-50 ring-2 ring-purple-200',
  served: 'border-green-400 bg-green-50',
};

const badgeColors: Record<string, string> = {
  received: 'bg-blue-100 text-blue-700',
  preparing: 'bg-yellow-100 text-yellow-700',
  ready: 'bg-purple-100 text-purple-800',
  served: 'bg-green-100 text-green-700',
};

const emptySubscribe = () => () => {};

function playNewOrderChime() {
  if (typeof window === 'undefined') return;
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(880, ctx.currentTime);
    osc.frequency.setValueAtTime(1174.66, ctx.currentTime + 0.11);
    gain.gain.setValueAtTime(0.08, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.35);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.36);
    setTimeout(() => {
      ctx.close().catch(() => {});
    }, 450);
  } catch {
    // Ignore browser autoplay restrictions
  }
}

export default function AdminOrdersPage() {
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [userRole, setUserRole] = useState<string>('admin');
  const [userName, setUserName] = useState<string>('');
  const mounted = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );

  const loadOrders = useCallback(() => {
    setLoading(true);
    setError(null);
    fetchOrders()
      .then((data) => {
        setOrders(data.filter((o) => !['completed', 'cancelled'].includes(o.status)));
      })
      .catch((err) => {
        setError(err instanceof Error ? err.message : 'Failed to load orders');
      })
      .finally(() => {
        setLoading(false);
      });
  }, []);

  useEffect(() => {
    let active = true;
    let storeId: string | undefined;
    let role: string | undefined;
    const socket = getSocket();

    const syncMissedOrders = () => {
      fetchOrders()
        .then((data) => {
          if (!active) return;
          setOrders(data.filter((o) => !['completed', 'cancelled'].includes(o.status)));
        })
        .catch(() => {});
    };

    Promise.all([fetchOrders(), getAdminProfile().catch(() => null)])
      .then(([data, profile]) => {
        if (!active) return;
        setOrders(data.filter((o) => !['completed', 'cancelled'].includes(o.status)));
        if (profile?.role) {
          role = profile.role;
          setUserRole(profile.role);
        }
        if (profile?.name) setUserName(profile.name);
        storeId = profile?.storeId || profile?.store?.id;
        socket.emit('join_admin', { storeId: storeId || undefined, role });
        setError(null);
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : 'Failed to load orders');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const handleNewOrder = (raw: any) => {
      const incoming = normalizeOrder(raw);
      setOrders((prev) => upsertOrder(prev, incoming));
      if (!role || ['admin', 'kitchen', 'staff'].includes(role)) {
        playNewOrderChime();
      }
    };

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const handleStatusUpdated = (raw: any) => {
      const updated = normalizeOrder(raw);
      setOrders((prev) => {
        if (['completed', 'cancelled'].includes(updated.status)) {
          return prev.filter((o) => o.id !== updated.id);
        }
        return upsertOrder(prev, updated);
      });
    };

    // Catch up missed events only when reconnecting or returning from sleep
    const handleReconnect = () => {
      socket.emit('join_admin', { storeId: storeId || undefined, role });
      syncMissedOrders();
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        if (!socket.connected) socket.connect();
        socket.emit('join_admin', { storeId: storeId || undefined, role });
        syncMissedOrders();
      }
    };

    socket.on('new_order', handleNewOrder);
    socket.on('order_status_updated', handleStatusUpdated);
    socket.on('order_ready', handleStatusUpdated);
    socket.io.on('reconnect', handleReconnect);
    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      active = false;
      socket.off('new_order', handleNewOrder);
      socket.off('order_status_updated', handleStatusUpdated);
      socket.off('order_ready', handleStatusUpdated);
      socket.io.off('reconnect', handleReconnect);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, []);

  const handleAdvanceStatus = async (order: Order, nextStatus: BackendOrderStatus) => {
    setUpdatingId(order.id);
    setActionError(null);
    try {
      const updated = await updateOrderStatus(order.id, nextStatus);
      setOrders((prev) => {
        if (['completed', 'cancelled'].includes(updated.status)) {
          return prev.filter((o) => o.id !== updated.id);
        }
        return prev.map((o) => (o.id === updated.id ? updated : o));
      });
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Failed to update status');
    } finally {
      setUpdatingId(null);
    }
  };

  const getNextStatus = (current: BackendOrderStatus): BackendOrderStatus | null => {
    const idx = statusFlow.indexOf(current);
    if (idx === -1) return null;
    return idx < statusFlow.length - 1 ? statusFlow[idx + 1] : null;
  };

  const canAdvanceTo = (nextStatus: BackendOrderStatus | 'completed'): boolean => {
    if (userRole === 'admin') return true;
    if (userRole === 'kitchen') return ['preparing', 'ready'].includes(nextStatus);
    if (userRole === 'server') return ['served', 'completed'].includes(nextStatus);
    return true;
  };

  const columns: { status: BackendOrderStatus; label: string }[] = [
    { status: 'received', label: '🆕 Received' },
    { status: 'preparing', label: '👨‍🍳 Preparing' },
    { status: 'ready', label: '🔔 Ready to Serve' },
    { status: 'served', label: '✅ Served' },
  ];

  const readyCount = orders.filter((o) => o.status === 'ready').length;

  return (
    <div>
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6">
        <div className="min-w-0">
          <div className="flex items-center gap-2.5 flex-wrap">
            <h2 className="text-xl sm:text-2xl font-bold text-gray-800">Live Orders</h2>
            {userRole === 'kitchen' && (
              <span className="inline-flex items-center gap-1 bg-amber-100 text-amber-800 text-xs font-bold px-2.5 py-1 rounded-full">
                <ChefHat size={13} /> Kitchen Mode (Preparing → Ready)
              </span>
            )}
            {userRole === 'server' && (
              <span className="inline-flex items-center gap-1 bg-blue-100 text-blue-800 text-xs font-bold px-2.5 py-1 rounded-full">
                <Utensils size={13} /> Server Mode (Ready → Served)
              </span>
            )}
          </div>
          <p className="text-sm text-gray-500 mt-0.5">
            Real-time kitchen &amp; service board synced across your store
            {userName ? ` • Signed in as ${userName} (${userRole})` : ''}.
          </p>
        </div>

        <div className="flex items-center flex-wrap gap-2">
          {(userRole === 'admin' || userRole === 'server') && (
            <Link
              href="/admin/take-order"
              className="inline-flex items-center gap-1.5 text-xs font-semibold bg-orange-500 hover:bg-orange-600 text-white px-3.5 py-2 rounded-lg shadow-sm"
            >
              <ShoppingBag size={14} />
              Take Order
            </Link>
          )}
          <button
            onClick={loadOrders}
            className="inline-flex items-center gap-1.5 text-xs font-semibold bg-white border border-gray-200 hover:bg-gray-50 text-gray-700 px-3 py-2 rounded-lg shadow-sm"
          >
            <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
            Refresh
          </button>
        </div>
      </div>

      {/* Prominent Ready Banner for Servers */}
      {readyCount > 0 && (userRole === 'server' || userRole === 'admin') && (
        <div className="bg-purple-50 border border-purple-200 text-purple-900 rounded-xl p-3.5 mb-5 flex items-center justify-between text-xs font-semibold">
          <span>
            🔔 <strong>{readyCount}</strong> {readyCount === 1 ? 'order is' : 'orders are'} prepared and waiting in <strong>Ready to Serve</strong>!
          </span>
        </div>
      )}

      {actionError && (
        <div className="bg-red-50 border border-red-200 text-red-700 rounded-xl p-4 mb-6 flex items-center justify-between text-sm">
          <span className="flex items-center gap-2">
            <AlertCircle size={16} /> {actionError}
          </span>
          <button onClick={() => setActionError(null)} className="text-xs font-bold text-red-700 hover:underline">
            Dismiss
          </button>
        </div>
      )}

      {error && (
        <div className="bg-red-50 border border-red-200 text-red-700 rounded-xl p-4 mb-6 flex items-center justify-between text-sm">
          <span className="flex items-center gap-2">
            <AlertCircle size={16} /> {error}
          </span>
          <button onClick={loadOrders} className="text-xs font-bold bg-red-600 text-white px-3 py-1.5 rounded-lg">
            Retry
          </button>
        </div>
      )}

      {loading && orders.length === 0 ? (
        <div className="text-center py-16 text-gray-400 flex flex-col items-center">
          <Loader2 size={30} className="animate-spin text-orange-500 mb-2" />
          <p className="text-sm">Loading live orders...</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-5">
          {columns.map(({ status, label }) => {
            const filtered = orders.filter((o) => o.status === status);
            // FIFO queue ONLY for Preparing: first order started preparing stays on top, latest goes to bottom
            const colOrders =
              status === 'preparing'
                ? [...filtered].sort((a, b) => {
                    const diff = a.updatedAt.getTime() - b.updatedAt.getTime();
                    return diff !== 0 ? diff : a.createdAt.getTime() - b.createdAt.getTime();
                  })
                : filtered;
            return (
              <div key={status} className="bg-gray-50 rounded-xl p-4">
                <div className="flex items-center justify-between mb-3">
                  <div className="flex items-center gap-1.5">
                    <h3 className="font-semibold text-gray-700 text-sm">{label}</h3>
                    {status === 'preparing' && colOrders.length > 0 && (
                      <span className="text-[10px] font-bold uppercase tracking-wider bg-amber-100 text-amber-800 px-1.5 py-0.5 rounded">
                        First In First Out
                      </span>
                    )}
                  </div>
                  <span className="text-xs bg-gray-200 text-gray-600 rounded-full px-2 py-0.5 font-medium">
                    {colOrders.length}
                  </span>
                </div>

                <div className="space-y-3">
                  {colOrders.length === 0 && (
                    <p className="text-center text-xs text-gray-400 py-8">No orders here</p>
                  )}
                  {colOrders.map((order, idx) => {
                    const nextStatus = getNextStatus(order.status);
                    const isUpdating = updatingId === order.id;

                    return (
                      <div
                        key={order.id}
                        className={`bg-white border-l-4 ${statusColors[order.status] || 'border-gray-300'} rounded-lg p-4 shadow-sm`}
                      >
                        <div className="flex items-center justify-between gap-2 mb-2">
                          <div>
                            <div className="flex items-center gap-2">
                              <span className="font-bold text-gray-800">
                                Table {order.tableNo || '?'}
                              </span>
                              {status === 'preparing' && (
                                <span
                                  className={`text-[10px] font-extrabold px-2 py-0.5 rounded-full ${
                                    idx === 0
                                      ? 'bg-orange-500 text-white'
                                      : 'bg-amber-100 text-amber-800'
                                  }`}
                                >
                                  {idx === 0 ? '#1 Priority' : `#${idx + 1} in queue`}
                                </span>
                              )}
                            </div>
                            <span className="text-[11px] font-mono text-gray-400">{order.orderNumber}</span>
                          </div>
                          <span
                            className={`text-xs px-2 py-0.5 rounded-full font-medium capitalize flex-shrink-0 ${
                              badgeColors[order.status] || 'bg-gray-100 text-gray-700'
                            }`}
                          >
                            {order.status}
                          </span>
                        </div>

                        <ul className="text-sm text-gray-600 mb-3 space-y-1">
                          {order.items.map((item, idx) => (
                            <li key={item.id || idx}>
                              <div className="flex justify-between gap-2">
                                <span className="min-w-0 break-words">
                                  {item.name} × {item.quantity}
                                </span>
                                <span className="font-medium flex-shrink-0">
                                  {formatCurrency(item.price * item.quantity)}
                                </span>
                              </div>
                              {item.notes && (
                                <p className="text-[11px] text-orange-600 italic">Note: {item.notes}</p>
                              )}
                            </li>
                          ))}
                        </ul>

                        <div className="flex items-center justify-between pt-2 border-t border-gray-100 gap-2">
                          <div>
                            <p className="text-xs font-bold text-gray-800">{formatCurrency(order.totalAmount)}</p>
                            <p className="text-xs text-gray-400">{mounted ? timeAgo(order.createdAt) : '—'}</p>
                          </div>

                          {nextStatus ? (
                            canAdvanceTo(nextStatus) ? (
                              <button
                                disabled={isUpdating}
                                onClick={() => handleAdvanceStatus(order, nextStatus)}
                                className={`inline-flex items-center gap-1 text-xs font-semibold disabled:opacity-60 text-white px-3 py-1.5 rounded-lg transition-colors capitalize ${
                                  nextStatus === 'ready'
                                    ? 'bg-purple-600 hover:bg-purple-700'
                                    : nextStatus === 'served'
                                    ? 'bg-green-600 hover:bg-green-700'
                                    : 'bg-orange-500 hover:bg-orange-600'
                                }`}
                              >
                                {isUpdating ? (
                                  <Loader2 size={12} className="animate-spin" />
                                ) : (
                                  <>
                                    Mark {nextStatus}
                                    <ChevronRight size={13} />
                                  </>
                                )}
                              </button>
                            ) : (
                              <span className="text-[11px] text-gray-400 italic">
                                {order.status === 'received' || order.status === 'preparing'
                                  ? 'Kitchen handling'
                                  : 'Server handling'}
                              </span>
                            )
                          ) : canAdvanceTo('completed') ? (
                            <button
                              disabled={isUpdating}
                              onClick={() => handleAdvanceStatus(order, 'completed')}
                              className="inline-flex items-center gap-1 text-xs font-semibold bg-green-600 hover:bg-green-700 disabled:opacity-60 text-white px-3 py-1.5 rounded-lg transition-colors"
                            >
                              {isUpdating ? <Loader2 size={12} className="animate-spin" /> : <CheckCircle size={13} />}
                              Complete
                            </button>
                          ) : (
                            <span className="text-[11px] text-green-600 font-semibold">Served</span>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
