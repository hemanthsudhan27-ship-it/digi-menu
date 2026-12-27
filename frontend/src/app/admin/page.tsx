'use client';

import { useEffect, useState, useCallback } from 'react';
import {
  fetchMenuItems,
  fetchOrders,
  fetchTables,
  fetchBillingSummary,
  normalizeOrder,
  upsertOrder,
} from '@/lib/api';
import { getSocket } from '@/lib/socket';
import type { MenuItem, Order, Table, BillingSummary } from '@/types';
import { formatCurrency, getStatusColor } from '@/lib/utils';
import {
  UtensilsCrossed,
  ClipboardList,
  TableProperties,
  TrendingUp,
  RefreshCw,
  AlertCircle,
} from 'lucide-react';

export default function AdminDashboardPage() {
  const [menuItems, setMenuItems] = useState<MenuItem[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [tables, setTables] = useState<Table[]>([]);
  const [summary, setSummary] = useState<BillingSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchAllDashboard = useCallback(async () => {
    const [m, o, t, s] = await Promise.all([
      fetchMenuItems(),
      fetchOrders(),
      fetchTables(),
      fetchBillingSummary(),
    ]);
    return { m, o, t, s };
  }, []);

  const loadDashboard = useCallback(() => {
    setLoading(true);
    setError(null);
    fetchAllDashboard()
      .then(({ m, o, t, s }) => {
        setMenuItems(m);
        setOrders(o);
        setTables(t);
        setSummary(s);
      })
      .catch((err) => {
        setError(err instanceof Error ? err.message : 'Failed to load dashboard data');
      })
      .finally(() => {
        setLoading(false);
      });
  }, [fetchAllDashboard]);

  useEffect(() => {
    let active = true;
    fetchAllDashboard()
      .then(({ m, o, t, s }) => {
        if (!active) return;
        setMenuItems(m);
        setOrders(o);
        setTables(t);
        setSummary(s);
        setError(null);
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : 'Failed to load dashboard data');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [fetchAllDashboard]);

  // Update orders & table occupancy in-memory on socket events (0 extra HTTP calls per new order)
  useEffect(() => {
    const socket = getSocket();

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const handleNewOrder = (raw: any) => {
      const incoming = normalizeOrder(raw);
      setOrders((prev) => upsertOrder(prev, incoming));
      if (incoming.tableNo) {
        setTables((prev) =>
          prev.map((t) =>
            t.number === incoming.tableNo ? { ...t, status: 'occupied', isOccupied: true } : t
          )
        );
      }
    };

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const handleStatusUpdated = (raw: any) => {
      const updated = normalizeOrder(raw);
      setOrders((prev) => upsertOrder(prev, updated));
      if (updated.paymentStatus === 'paid') {
        fetchBillingSummary().then(setSummary).catch(() => {});
      }
    };

    socket.on('new_order', handleNewOrder);
    socket.on('order_status_updated', handleStatusUpdated);
    return () => {
      socket.off('new_order', handleNewOrder);
      socket.off('order_status_updated', handleStatusUpdated);
    };
  }, []);

  const totalItems = menuItems.length;
  const outOfStockCount = menuItems.filter((i) => i.isOutOfStock).length;
  const activeOrders = orders.filter(
    (o) => !['served', 'completed', 'cancelled'].includes(o.status)
  ).length;
  const occupiedTables = tables.filter((t) => t.isOccupied).length;
  const totalRevenue = summary?.totalRevenue ?? 0;

  const stats = [
    {
      label: 'Menu Items',
      value: totalItems,
      sub: `${outOfStockCount} out of stock`,
      icon: UtensilsCrossed,
      color: 'bg-blue-500',
    },
    {
      label: 'Active Orders',
      value: activeOrders,
      sub: 'Received / Preparing / Ready',
      icon: ClipboardList,
      color: 'bg-yellow-500',
    },
    {
      label: 'Occupied Tables',
      value: `${occupiedTables} / ${tables.length}`,
      sub: 'Currently in use',
      icon: TableProperties,
      color: 'bg-purple-500',
    },
    {
      label: "Today's Revenue",
      value: formatCurrency(totalRevenue),
      sub: `${summary?.paidOrdersCount ?? 0} paid orders`,
      icon: TrendingUp,
      color: 'bg-green-500',
    },
  ];

  return (
    <div>
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-6">
        <div>
          <h2 className="text-xl sm:text-2xl font-bold text-gray-800 mb-1">Dashboard</h2>
          <p className="text-sm text-gray-500">
            Live overview of your cafe&apos;s menu, tables, orders &amp; revenue.
          </p>
        </div>
        <button
          onClick={loadDashboard}
          className="self-start sm:self-auto inline-flex items-center gap-1.5 text-xs font-semibold bg-white border border-gray-200 hover:bg-gray-50 text-gray-700 px-3 py-2 rounded-lg shadow-sm"
        >
          <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
          Refresh
        </button>
      </div>

      {error && (
        <div className="bg-red-50 border border-red-200 text-red-700 rounded-xl p-4 mb-6 flex items-center justify-between text-sm">
          <span className="flex items-center gap-2">
            <AlertCircle size={16} /> {error}
          </span>
          <button
            onClick={loadDashboard}
            className="text-xs font-bold bg-red-600 text-white px-3 py-1.5 rounded-lg"
          >
            Retry
          </button>
        </div>
      )}

      {/* Stats Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 mb-8">
        {stats.map(({ label, value, sub, icon: Icon, color }) => (
          <div key={label} className="bg-white rounded-xl shadow-sm p-5 flex items-start gap-4">
            <div className={`${color} text-white p-3 rounded-lg`}>
              <Icon size={22} />
            </div>
            <div>
              <p className="text-sm text-gray-500">{label}</p>
              <p className="text-2xl font-bold text-gray-800">{loading ? '—' : value}</p>
              <p className="text-xs text-gray-400 mt-0.5">{sub}</p>
            </div>
          </div>
        ))}
      </div>

      {/* Recent Orders */}
      <div className="bg-white rounded-xl shadow-sm p-5">
        <h3 className="font-semibold text-gray-700 mb-4">Recent Orders</h3>
        {orders.length === 0 ? (
          <p className="text-sm text-gray-400 py-8 text-center">
            {loading ? 'Loading recent orders...' : 'No orders yet.'}
          </p>
        ) : (
          <>
            {/* Mobile Compact Order Cards */}
            <div className="sm:hidden divide-y divide-gray-100">
              {orders.slice(0, 10).map((order) => (
                <div key={order.id} className="py-3 flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-sm text-gray-900">Table {order.tableNo || '?'}</span>
                      <span className="font-mono text-[11px] text-gray-500">{order.orderNumber}</span>
                    </div>
                    <p className="text-xs text-gray-500 mt-0.5">
                      {order.items.length} items • {formatCurrency(order.totalAmount)}
                    </p>
                    <span
                      className={`inline-block mt-1.5 px-2 py-0.5 rounded-full text-[11px] font-medium capitalize ${
                        order.paymentStatus === 'paid'
                          ? 'bg-green-100 text-green-700'
                          : 'bg-gray-100 text-gray-600'
                      }`}
                    >
                      {order.paymentStatus === 'paid' ? `Paid (${order.paymentMethod})` : 'Pending'}
                    </span>
                  </div>
                  <span
                    className={`px-2 py-1 rounded-full text-xs font-medium capitalize flex-shrink-0 ${getStatusColor(
                      order.status
                    )}`}
                  >
                    {order.status}
                  </span>
                </div>
              ))}
            </div>

            {/* Tablet/Desktop Table */}
            <div className="hidden sm:block overflow-x-auto">
              <table className="w-full min-w-[540px] text-sm">
                <thead>
                  <tr className="text-left text-gray-500 border-b">
                    <th className="pb-2 font-medium">Order</th>
                    <th className="pb-2 font-medium">Table</th>
                    <th className="pb-2 font-medium">Items</th>
                    <th className="pb-2 font-medium">Total</th>
                    <th className="pb-2 font-medium">Payment</th>
                    <th className="pb-2 font-medium">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-50">
                  {orders.slice(0, 10).map((order) => (
                    <tr key={order.id} className="hover:bg-gray-50">
                      <td className="py-3 font-mono text-xs text-gray-600">{order.orderNumber}</td>
                      <td className="py-3 font-semibold">Table {order.tableNo || '?'}</td>
                      <td className="py-3 text-gray-600">{order.items.length} items</td>
                      <td className="py-3 font-semibold">{formatCurrency(order.totalAmount)}</td>
                      <td className="py-3">
                        <span
                          className={`px-2 py-0.5 rounded-full text-xs font-medium capitalize ${
                            order.paymentStatus === 'paid'
                              ? 'bg-green-100 text-green-700'
                              : 'bg-gray-100 text-gray-600'
                          }`}
                        >
                          {order.paymentStatus === 'paid' ? `Paid (${order.paymentMethod})` : 'Pending'}
                        </span>
                      </td>
                      <td className="py-3">
                        <span
                          className={`px-2 py-1 rounded-full text-xs font-medium capitalize ${getStatusColor(
                            order.status
                          )}`}
                        >
                          {order.status}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
