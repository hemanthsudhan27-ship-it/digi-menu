'use client';

import { useState, useEffect } from 'react';
import { mockOrders } from '@/lib/mockData';
import { Order, OrderStatus } from '@/types';
import { formatCurrency, timeAgo } from '@/lib/utils';
import { ChevronRight } from 'lucide-react';

const statusFlow: OrderStatus[] = ['New', 'Preparing', 'Served'];

const statusColors: Record<OrderStatus, string> = {
  New: 'border-blue-400 bg-blue-50',
  Preparing: 'border-yellow-400 bg-yellow-50',
  Served: 'border-green-400 bg-green-50',
};

const badgeColors: Record<OrderStatus, string> = {
  New: 'bg-blue-100 text-blue-700',
  Preparing: 'bg-yellow-100 text-yellow-700',
  Served: 'bg-green-100 text-green-700',
};

export default function AdminOrdersPage() {
  const [orders, setOrders] = useState<Order[]>(mockOrders);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  const advanceStatus = (orderId: string) => {
    setOrders((prev) =>
      prev.map((order) => {
        if (order.id !== orderId) return order;
        const currentIndex = statusFlow.indexOf(order.status);
        const nextStatus = statusFlow[Math.min(currentIndex + 1, statusFlow.length - 1)];
        return { ...order, status: nextStatus, updatedAt: new Date() };
      })
    );
  };

  const getNextStatus = (current: OrderStatus): OrderStatus | null => {
    const idx = statusFlow.indexOf(current);
    return idx < statusFlow.length - 1 ? statusFlow[idx + 1] : null;
  };

  const columns: { status: OrderStatus; label: string }[] = [
    { status: 'New', label: '🆕 New' },
    { status: 'Preparing', label: '👨‍🍳 Preparing' },
    { status: 'Served', label: '✅ Served' },
  ];

  return (
    <div>
      <h2 className="text-2xl font-bold text-gray-800 mb-1">Live Orders</h2>
      <p className="text-sm text-gray-500 mb-6">
        Manage and update order statuses in real time.
      </p>

      {/* Kanban Board */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        {columns.map(({ status, label }) => {
          const colOrders = orders.filter((o) => o.status === status);
          return (
            <div key={status} className="bg-gray-50 rounded-xl p-4">
              {/* Column header */}
              <div className="flex items-center justify-between mb-3">
                <h3 className="font-semibold text-gray-700">{label}</h3>
                <span className="text-xs bg-gray-200 text-gray-600 rounded-full px-2 py-0.5 font-medium">
                  {colOrders.length}
                </span>
              </div>

              {/* Order Cards */}
              <div className="space-y-3">
                {colOrders.length === 0 && (
                  <p className="text-center text-xs text-gray-400 py-8">No orders here</p>
                )}
                {colOrders.map((order) => {
                  const nextStatus = getNextStatus(order.status);
                  return (
                    <div
                      key={order.id}
                      className={`bg-white border-l-4 ${statusColors[order.status]} rounded-lg p-4 shadow-sm`}
                    >
                      {/* Header */}
                      <div className="flex items-center justify-between mb-2">
                        <span className="font-bold text-gray-800">
                          Table {order.tableId.replace('table-', '')}
                        </span>
                        <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${badgeColors[order.status]}`}>
                          {order.status}
                        </span>
                      </div>

                      {/* Items */}
                      <ul className="text-sm text-gray-600 mb-3 space-y-0.5">
                        {order.items.map((item) => (
                          <li key={item.menuItemId} className="flex justify-between">
                            <span>{item.name} × {item.quantity}</span>
                            <span className="font-medium">{formatCurrency(item.price * item.quantity)}</span>
                          </li>
                        ))}
                      </ul>

                      {/* Footer */}
                      <div className="flex items-center justify-between pt-2 border-t border-gray-100">
                        <div>
                          <p className="text-xs font-bold text-gray-800">{formatCurrency(order.totalAmount)}</p>
                          <p className="text-xs text-gray-400">{mounted ? timeAgo(order.createdAt) : '—'}</p>
                        </div>
                        {nextStatus && (
                          <button
                            onClick={() => advanceStatus(order.id)}
                            className="inline-flex items-center gap-1 text-xs font-semibold bg-orange-500 hover:bg-orange-600 text-white px-3 py-1.5 rounded-lg transition-colors"
                          >
                            Mark {nextStatus}
                            <ChevronRight size={13} />
                          </button>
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
    </div>
  );
}
