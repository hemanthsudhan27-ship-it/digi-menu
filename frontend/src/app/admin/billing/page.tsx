'use client';

import { useState, useEffect, useCallback, useMemo } from 'react';
import {
  fetchOrders,
  fetchBillingSummary,
  recordOrderPayment,
  updateOrderStatus,
  normalizeOrder,
  upsertOrder,
} from '@/lib/api';
import { getSocket } from '@/lib/socket';
import type { Order, BillingSummary, OrderItem } from '@/types';
import { formatCurrency, calcTax } from '@/lib/utils';
import {
  Printer,
  CheckCircle,
  CreditCard,
  DollarSign,
  QrCode,
  Receipt,
  Clock,
  Search,
  RefreshCw,
  Loader2,
  AlertCircle,
} from 'lucide-react';

interface TableBillGroup {
  tableId: string;
  tableNumber: number;
  orders: Order[];
  items: OrderItem[];
  subtotal: number;
  tax: number;
  total: number;
}

export default function AdminBillingPage() {
  const [orders, setOrders] = useState<Order[]>([]);
  const [summary, setSummary] = useState<BillingSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [settlingTableId, setSettlingTableId] = useState<string | null>(null);

  const [selectedPaymentMethods, setSelectedPaymentMethods] = useState<Record<string, 'cash' | 'upi' | 'card'>>({});
  const [activeTab, setActiveTab] = useState<'active' | 'history'>('active');
  const [searchTerm, setSearchTerm] = useState('');

  const fetchAllBilling = useCallback(async () => {
    const [allOrders, billingSummary] = await Promise.all([
      fetchOrders(),
      fetchBillingSummary(),
    ]);
    return { allOrders, billingSummary };
  }, []);

  const loadBillingData = useCallback(() => {
    setLoading(true);
    setError(null);
    fetchAllBilling()
      .then(({ allOrders, billingSummary }) => {
        setOrders(allOrders);
        setSummary(billingSummary);
      })
      .catch((err) => {
        setError(err instanceof Error ? err.message : 'Failed to load billing records');
      })
      .finally(() => {
        setLoading(false);
      });
  }, [fetchAllBilling]);

  useEffect(() => {
    let active = true;
    fetchAllBilling()
      .then(({ allOrders, billingSummary }) => {
        if (!active) return;
        setOrders(allOrders);
        setSummary(billingSummary);
        setError(null);
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : 'Failed to load billing records');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [fetchAllBilling]);

  // Update active bills in-memory on socket events (0 extra HTTP calls per new order)
  useEffect(() => {
    const socket = getSocket();

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const handleNewOrder = (raw: any) => {
      const incoming = normalizeOrder(raw);
      setOrders((prev) => upsertOrder(prev, incoming));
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

  // Group unpaid active orders by table
  const activeTableBills = useMemo<TableBillGroup[]>(() => {
    const unpaid = orders.filter(
      (o) => o.paymentStatus !== 'paid' && o.status !== 'cancelled'
    );

    const byTable = new Map<string, Order[]>();
    for (const order of unpaid) {
      const list = byTable.get(order.tableId) || [];
      list.push(order);
      byTable.set(order.tableId, list);
    }

    const groups: TableBillGroup[] = [];
    for (const [tableId, tableOrders] of byTable.entries()) {
      const tableNumber = tableOrders[0]?.tableNo ?? 0;
      const items = tableOrders.flatMap((o) => o.items);
      const subtotal = tableOrders.reduce((acc, o) => acc + o.totalAmount, 0);
      const tax = calcTax(subtotal);
      groups.push({
        tableId,
        tableNumber,
        orders: tableOrders,
        items,
        subtotal,
        tax,
        total: subtotal + tax,
      });
    }

    return groups.sort((a, b) => a.tableNumber - b.tableNumber);
  }, [orders]);

  // Paid orders for Settled History
  const settledOrders = useMemo(
    () => orders.filter((o) => o.paymentStatus === 'paid'),
    [orders]
  );

  const handlePrint = (bill: {
    tableNumber: number;
    orderLabel: string;
    items: OrderItem[];
    subtotal: number;
    tax: number;
    total: number;
    paymentMethod?: string;
  }) => {
    const now = new Date();
    const printContent = `
      =================================
               DIGIMENU CAFE           
          Premium Dining & Cafe        
      =================================
      Table Number : Table ${bill.tableNumber}
      Order(s)     : ${bill.orderLabel}
      Date & Time  : ${now.toLocaleString()}
      Payment      : ${(bill.paymentMethod || 'Pending').toUpperCase()}
      ---------------------------------
      ITEMS ORDERED:
${bill.items.map((i) => `      ${i.name.padEnd(20)} x${i.quantity}  ${formatCurrency(i.price * i.quantity)}`).join('\n')}
      ---------------------------------
      Subtotal     : ${formatCurrency(bill.subtotal)}
      GST (5%)     : ${formatCurrency(bill.tax)}
      =================================
      NET TOTAL    : ${formatCurrency(bill.total)}
      =================================
             THANK YOU FOR DINING      
               PLEASE VISIT AGAIN!     
      =================================
    `;
    const win = window.open('', '_blank');
    if (win) {
      win.document.write(`
        <html>
          <head>
            <title>Receipt - Table ${bill.tableNumber}</title>
            <style>
              body { font-family: monospace; padding: 24px; font-size: 13px; line-height: 1.4; color: #111; }
              pre { margin: 0; white-space: pre-wrap; }
            </style>
          </head>
          <body>
            <pre>${printContent}</pre>
          </body>
        </html>
      `);
      win.document.close();
      win.focus();
      setTimeout(() => {
        win.print();
      }, 250);
    }
  };

  const handleSettleTable = async (group: TableBillGroup) => {
    const method = selectedPaymentMethods[group.tableId] || 'cash';
    setSettlingTableId(group.tableId);
    try {
      await Promise.all(
        group.orders.map(async (ord) => {
          await recordOrderPayment(ord.id, method);
          if (ord.status !== 'completed') {
            await updateOrderStatus(ord.id, 'completed');
          }
        })
      );
      await loadBillingData();
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Failed to record payment');
    } finally {
      setSettlingTableId(null);
    }
  };

  return (
    <div>
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6">
        <div>
          <h2 className="text-2xl font-bold text-gray-800">Billing &amp; Table Checkout</h2>
          <p className="text-sm text-gray-500 mt-0.5">
            Review active table tabs, select payment modes, print receipts, and settle orders.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={loadBillingData}
            className="inline-flex items-center gap-1.5 text-xs font-semibold bg-white border border-gray-200 hover:bg-gray-50 text-gray-700 px-3 py-2 rounded-lg shadow-sm"
          >
            <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
            Refresh
          </button>

          <div className="flex items-center bg-gray-200/80 p-1 rounded-xl text-xs font-bold max-w-full overflow-x-auto">
            <button
              onClick={() => setActiveTab('active')}
              className={`px-3 sm:px-4 py-2 rounded-lg whitespace-nowrap transition-all ${
                activeTab === 'active' ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-600 hover:text-gray-900'
              }`}
            >
              Active Tables ({activeTableBills.length})
            </button>
            <button
              onClick={() => setActiveTab('history')}
              className={`px-3 sm:px-4 py-2 rounded-lg whitespace-nowrap transition-all ${
                activeTab === 'history' ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-600 hover:text-gray-900'
              }`}
            >
              Settled Receipts ({settledOrders.length})
            </button>
          </div>
        </div>
      </div>

      {error && (
        <div className="bg-red-50 border border-red-200 text-red-700 rounded-xl p-4 mb-6 flex items-center justify-between text-sm">
          <span className="flex items-center gap-2">
            <AlertCircle size={16} /> {error}
          </span>
          <button onClick={loadBillingData} className="text-xs font-bold bg-red-600 text-white px-3 py-1.5 rounded-lg">
            Retry
          </button>
        </div>
      )}

      {/* Summary Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
        <div className="bg-white rounded-xl shadow-sm p-4 border border-gray-100 flex items-center justify-between">
          <div>
            <p className="text-xs text-gray-400 font-semibold uppercase tracking-wider">Unsettled Tables</p>
            <p className="text-2xl font-bold text-gray-800 mt-1">{activeTableBills.length}</p>
          </div>
          <div className="p-3 bg-amber-50 text-amber-600 rounded-xl">
            <Clock size={22} />
          </div>
        </div>

        <div className="bg-white rounded-xl shadow-sm p-4 border border-gray-100 flex items-center justify-between">
          <div>
            <p className="text-xs text-gray-400 font-semibold uppercase tracking-wider">Orders Paid Today</p>
            <p className="text-2xl font-bold text-gray-800 mt-1">{summary?.paidOrdersCount ?? settledOrders.length}</p>
          </div>
          <div className="p-3 bg-green-50 text-green-600 rounded-xl">
            <CheckCircle size={22} />
          </div>
        </div>

        <div className="bg-white rounded-xl shadow-sm p-4 border border-gray-100 flex items-center justify-between">
          <div>
            <p className="text-xs text-gray-400 font-semibold uppercase tracking-wider">Today&apos;s Revenue</p>
            <p className="text-2xl font-bold text-gray-800 mt-1">
              {formatCurrency(summary?.totalRevenue ?? 0)}
            </p>
          </div>
          <div className="p-3 bg-blue-50 text-blue-600 rounded-xl">
            <Receipt size={22} />
          </div>
        </div>
      </div>

      {/* Tab Content: Active Tables */}
      {activeTab === 'active' && (
        <>
          {loading && activeTableBills.length === 0 ? (
            <div className="text-center py-16 text-gray-400 flex flex-col items-center">
              <Loader2 size={30} className="animate-spin text-orange-500 mb-2" />
              <p className="text-sm">Loading active table bills...</p>
            </div>
          ) : activeTableBills.length === 0 ? (
            <div className="text-center py-16 bg-white rounded-2xl shadow-sm border border-gray-100">
              <Receipt size={40} className="mx-auto text-gray-300 mb-3" />
              <p className="text-lg font-bold text-gray-700">No Unsettled Tables</p>
              <p className="text-sm text-gray-400 mt-1">All table tabs are currently settled.</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {activeTableBills.map((group) => {
                const paymentMode = selectedPaymentMethods[group.tableId] || 'cash';
                const isSettling = settlingTableId === group.tableId;
                const orderLabel = group.orders.map((o) => o.orderNumber).join(', ');

                return (
                  <div
                    key={group.tableId}
                    className="bg-white rounded-2xl shadow-sm overflow-hidden border border-gray-100 hover:shadow-md transition-all"
                  >
                    <div className="flex items-center justify-between px-5 py-3.5 bg-gray-50/80 border-b border-gray-100">
                      <div>
                        <h3 className="font-extrabold text-base text-gray-800">Table {group.tableNumber}</h3>
                        <p className="text-xs font-mono text-gray-400 truncate max-w-[180px]">{orderLabel}</p>
                      </div>
                      <span className="text-xs font-bold text-amber-700 bg-amber-100 px-2.5 py-1 rounded-full">
                        {group.orders.length} {group.orders.length === 1 ? 'order' : 'orders'}
                      </span>
                    </div>

                    <div className="px-5 py-4 space-y-2 max-h-48 overflow-y-auto divide-y divide-gray-50">
                      {group.items.map((item, idx) => (
                        <div key={item.id || idx} className="flex justify-between items-center text-sm pt-1.5 first:pt-0">
                          <div>
                            <span className="text-gray-800 font-medium">{item.name}</span>
                            <span className="text-xs text-gray-400 ml-1.5 font-mono">x{item.quantity}</span>
                          </div>
                          <span className="font-semibold text-gray-700">
                            {formatCurrency(item.price * item.quantity)}
                          </span>
                        </div>
                      ))}
                    </div>

                    <div className="px-5 py-3 bg-gray-50/50 border-t border-gray-100 space-y-1.5 text-sm">
                      <div className="flex justify-between text-gray-500 text-xs">
                        <span>Subtotal</span>
                        <span className="font-medium">{formatCurrency(group.subtotal)}</span>
                      </div>
                      <div className="flex justify-between text-gray-500 text-xs">
                        <span>GST (5%)</span>
                        <span className="font-medium">{formatCurrency(group.tax)}</span>
                      </div>
                      <div className="flex justify-between font-extrabold text-gray-900 text-base pt-2 border-t border-gray-200">
                        <span>Total Due</span>
                        <span className="text-orange-600">{formatCurrency(group.total)}</span>
                      </div>
                    </div>

                    <div className="p-4 bg-white border-t border-gray-100 space-y-3">
                      <div>
                        <label className="text-[11px] font-bold uppercase tracking-wider text-gray-400 block mb-1.5">
                          Payment Method
                        </label>
                        <div className="grid grid-cols-3 gap-1.5 text-xs">
                          {(['cash', 'upi', 'card'] as const).map((method) => (
                            <button
                              key={method}
                              type="button"
                              onClick={() =>
                                setSelectedPaymentMethods((prev) => ({
                                  ...prev,
                                  [group.tableId]: method,
                                }))
                              }
                              className={`py-1.5 px-2 rounded-lg font-bold border transition-all flex items-center justify-center gap-1 uppercase ${
                                paymentMode === method
                                  ? 'bg-orange-500 border-orange-500 text-white shadow-sm'
                                  : 'border-gray-200 text-gray-600 hover:bg-gray-50'
                              }`}
                            >
                              {method === 'cash' && <DollarSign size={12} />}
                              {method === 'upi' && <QrCode size={12} />}
                              {method === 'card' && <CreditCard size={12} />}
                              {method}
                            </button>
                          ))}
                        </div>
                      </div>

                      <div className="flex gap-2">
                        <button
                          onClick={() =>
                            handlePrint({
                              tableNumber: group.tableNumber,
                              orderLabel,
                              items: group.items,
                              subtotal: group.subtotal,
                              tax: group.tax,
                              total: group.total,
                              paymentMethod: paymentMode,
                            })
                          }
                          className="flex-1 inline-flex items-center justify-center gap-1.5 border border-gray-200 text-gray-700 hover:bg-gray-50 font-semibold text-xs py-2.5 rounded-xl transition-colors shadow-sm"
                        >
                          <Printer size={14} /> Print Receipt
                        </button>
                        <button
                          disabled={isSettling}
                          onClick={() => handleSettleTable(group)}
                          className="flex-1 inline-flex items-center justify-center gap-1.5 bg-green-600 hover:bg-green-700 disabled:opacity-60 text-white font-semibold text-xs py-2.5 rounded-xl transition-colors shadow-sm"
                        >
                          {isSettling ? <Loader2 size={14} className="animate-spin" /> : <CheckCircle size={14} />}
                          Settle &amp; Close
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </>
      )}

      {/* Tab Content: Settled History */}
      {activeTab === 'history' && (
        <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
          <div className="p-4 border-b border-gray-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <h3 className="font-bold text-gray-800 text-sm">Settled Bills Record</h3>
            <div className="relative w-full sm:w-56">
              <Search size={14} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-gray-400" />
              <input
                type="text"
                placeholder="Search table or order..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full pl-8 pr-3 py-1.5 text-base sm:text-xs border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-orange-400"
              />
            </div>
          </div>

          {settledOrders.length === 0 ? (
            <div className="text-center py-12 text-gray-400">
              <p className="text-sm font-medium">No settled bills recorded yet.</p>
            </div>
          ) : (
            <>
              {/* Mobile Settled Cards (< md) */}
              <div className="md:hidden divide-y divide-gray-100">
                {settledOrders
                  .filter(
                    (o) =>
                      o.orderNumber.toLowerCase().includes(searchTerm.toLowerCase()) ||
                      String(o.tableNo).includes(searchTerm)
                  )
                  .map((o) => {
                    const tax = calcTax(o.totalAmount);
                    const grandTotal = o.totalAmount + tax;
                    return (
                      <div key={o.id} className="p-4 flex items-center justify-between gap-3">
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-bold text-sm text-gray-900">Table {o.tableNo}</span>
                            <span className="font-mono text-xs text-gray-500">{o.orderNumber}</span>
                          </div>
                          <p className="text-xs text-gray-500 mt-0.5">
                            {o.items.length} items · <span className="uppercase font-semibold">{o.paymentMethod}</span> ·{' '}
                            {o.updatedAt.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                          </p>
                          <p className="text-sm font-bold text-gray-900 mt-1">{formatCurrency(grandTotal)}</p>
                        </div>
                        <button
                          onClick={() =>
                            handlePrint({
                              tableNumber: o.tableNo,
                              orderLabel: o.orderNumber,
                              items: o.items,
                              subtotal: o.totalAmount,
                              tax,
                              total: grandTotal,
                              paymentMethod: o.paymentMethod,
                            })
                          }
                          className="inline-flex items-center gap-1 px-3 py-2 rounded-lg bg-orange-50 text-orange-600 hover:bg-orange-100 font-semibold text-xs flex-shrink-0"
                        >
                          <Printer size={13} /> Print
                        </button>
                      </div>
                    );
                  })}
              </div>

              {/* Tablet & Desktop Table (>= md) */}
              <div className="hidden md:block overflow-x-auto">
                <table className="w-full min-w-[640px] text-xs text-left">
                <thead className="bg-gray-50 text-gray-500 font-bold uppercase tracking-wider border-b border-gray-100">
                  <tr>
                    <th className="px-4 py-3">Order</th>
                    <th className="px-4 py-3">Table</th>
                    <th className="px-4 py-3">Items</th>
                    <th className="px-4 py-3">Payment</th>
                    <th className="px-4 py-3">Time</th>
                    <th className="px-4 py-3">Total (incl. GST)</th>
                    <th className="px-4 py-3 text-right">Receipt</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-50">
                  {settledOrders
                    .filter(
                      (o) =>
                        o.orderNumber.toLowerCase().includes(searchTerm.toLowerCase()) ||
                        String(o.tableNo).includes(searchTerm)
                    )
                    .map((o) => {
                      const tax = calcTax(o.totalAmount);
                      const grandTotal = o.totalAmount + tax;
                      return (
                        <tr key={o.id} className="hover:bg-gray-50">
                          <td className="px-4 py-3 font-mono font-medium text-gray-600">{o.orderNumber}</td>
                          <td className="px-4 py-3 font-bold text-gray-800">Table {o.tableNo}</td>
                          <td className="px-4 py-3 text-gray-600">{o.items.length} items</td>
                          <td className="px-4 py-3">
                            <span className="inline-flex items-center gap-1 font-semibold uppercase text-gray-700 bg-gray-100 px-2 py-0.5 rounded-full">
                              {o.paymentMethod}
                            </span>
                          </td>
                          <td className="px-4 py-3 text-gray-500">
                            {o.updatedAt.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                          </td>
                          <td className="px-4 py-3 font-bold text-gray-900">{formatCurrency(grandTotal)}</td>
                          <td className="px-4 py-3 text-right">
                            <button
                              onClick={() =>
                                handlePrint({
                                  tableNumber: o.tableNo,
                                  orderLabel: o.orderNumber,
                                  items: o.items,
                                  subtotal: o.totalAmount,
                                  tax,
                                  total: grandTotal,
                                  paymentMethod: o.paymentMethod,
                                })
                              }
                              className="inline-flex items-center gap-1 text-orange-600 hover:text-orange-700 font-semibold"
                            >
                              <Printer size={13} /> Print
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                </tbody>
              </table>
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
}
