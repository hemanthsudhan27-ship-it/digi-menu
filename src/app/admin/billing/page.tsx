'use client';

import { useState } from 'react';
import { mockOrders, mockTables } from '@/lib/mockData';
import type { Bill, OrderItem } from '@/types';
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
  Check
} from 'lucide-react';

interface SettledBill extends Omit<Bill, 'generatedAt'> {
  paymentMethod: 'Cash' | 'UPI' | 'Card';
  settledAtTimeStr: string;
}

export default function AdminBillingPage() {
  const [closedTables, setClosedTables] = useState<Set<string>>(new Set());
  const [settledBills, setSettledBills] = useState<SettledBill[]>([]);
  const [selectedPaymentMethods, setSelectedPaymentMethods] = useState<Record<string, 'Cash' | 'UPI' | 'Card'>>({});
  const [activeTab, setActiveTab] = useState<'active' | 'history'>('active');
  const [searchTerm, setSearchTerm] = useState('');

  const occupiedTables = mockTables.filter((t) => t.isOccupied && t.currentOrderId);

  const generateBill = (tableId: string, orderId: string): Omit<Bill, 'generatedAt'> | null => {
    const order = mockOrders.find((o) => o.id === orderId);
    const table = mockTables.find((t) => t.id === tableId);
    if (!order || !table) return null;
    const subtotal = order.totalAmount;
    const tax = calcTax(subtotal);
    return {
      orderId: order.id,
      tableId: table.id,
      tableNumber: table.number,
      items: order.items,
      subtotal,
      tax,
      total: subtotal + tax,
    };
  };

  const handlePrint = (bill: Omit<Bill, 'generatedAt'>, paymentMethod?: string) => {
    const now = new Date();
    const printContent = `
      =================================
               DIGIMENU CAFE           
          Premium Dining & Cafe        
      =================================
      Table Number : Table ${bill.tableNumber}
      Order ID     : ${bill.orderId}
      Date & Time  : ${now.toLocaleString()}
      Payment      : ${paymentMethod || 'Pending'}
      ---------------------------------
      ITEMS ORDERED:
${bill.items.map((i: OrderItem) => `      ${i.name.padEnd(20)} x${i.quantity}  ${formatCurrency(i.price * i.quantity)}`).join('\n')}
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

  const handleCloseTable = (tableId: string, bill: Omit<Bill, 'generatedAt'>) => {
    const method = selectedPaymentMethods[tableId] || 'Cash';
    const now = new Date();
    const settled: SettledBill = {
      ...bill,
      paymentMethod: method,
      settledAtTimeStr: now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };

    setClosedTables((prev) => new Set(prev).add(tableId));
    setSettledBills((prev) => [settled, ...prev]);
  };

  const activeBillsCount = occupiedTables.filter((t) => !closedTables.has(t.id)).length;
  const totalSettledAmount = settledBills.reduce((acc, b) => acc + b.total, 0);

  return (
    <div>
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-2xl font-bold text-gray-800">Billing & Table Checkout</h2>
            <span className="bg-orange-100 text-orange-700 text-xs font-semibold px-2.5 py-0.5 rounded-full">
              Phase 5
            </span>
          </div>
          <p className="text-sm text-gray-500 mt-0.5">
            Review active table tabs, select payment modes, print receipts, and settle orders.
          </p>
        </div>

        {/* Tab switch */}
        <div className="flex items-center bg-gray-200/80 p-1 rounded-xl text-xs font-bold">
          <button
            onClick={() => setActiveTab('active')}
            className={`px-4 py-2 rounded-lg transition-all ${
              activeTab === 'active' ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-600 hover:text-gray-900'
            }`}
          >
            Active Tables ({activeBillsCount})
          </button>
          <button
            onClick={() => setActiveTab('history')}
            className={`px-4 py-2 rounded-lg transition-all ${
              activeTab === 'history' ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-600 hover:text-gray-900'
            }`}
          >
            Settled Receipts ({settledBills.length})
          </button>
        </div>
      </div>

      {/* Summary Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
        <div className="bg-white rounded-xl shadow-sm p-4 border border-gray-100 flex items-center justify-between">
          <div>
            <p className="text-xs text-gray-400 font-semibold uppercase tracking-wider">Unsettled Tables</p>
            <p className="text-2xl font-bold text-gray-800 mt-1">{activeBillsCount}</p>
          </div>
          <div className="p-3 bg-amber-50 text-amber-600 rounded-xl">
            <Clock size={22} />
          </div>
        </div>

        <div className="bg-white rounded-xl shadow-sm p-4 border border-gray-100 flex items-center justify-between">
          <div>
            <p className="text-xs text-gray-400 font-semibold uppercase tracking-wider">Tables Settled Today</p>
            <p className="text-2xl font-bold text-gray-800 mt-1">{settledBills.length}</p>
          </div>
          <div className="p-3 bg-green-50 text-green-600 rounded-xl">
            <CheckCircle size={22} />
          </div>
        </div>

        <div className="bg-white rounded-xl shadow-sm p-4 border border-gray-100 flex items-center justify-between">
          <div>
            <p className="text-xs text-gray-400 font-semibold uppercase tracking-wider">Total Billed Collected</p>
            <p className="text-2xl font-bold text-gray-800 mt-1">{formatCurrency(totalSettledAmount)}</p>
          </div>
          <div className="p-3 bg-blue-50 text-blue-600 rounded-xl">
            <Receipt size={22} />
          </div>
        </div>
      </div>

      {/* Tab Content: Active Tables */}
      {activeTab === 'active' && (
        <>
          {occupiedTables.length === 0 ? (
            <div className="text-center py-16 bg-white rounded-2xl shadow-sm border border-gray-100">
              <Receipt size={40} className="mx-auto text-gray-300 mb-3" />
              <p className="text-lg font-bold text-gray-700">No Occupied Tables</p>
              <p className="text-sm text-gray-400 mt-1">All tables are currently available and cleared.</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {occupiedTables.map((table) => {
                const bill = generateBill(table.id, table.currentOrderId!);
                const isClosed = closedTables.has(table.id);
                if (!bill) return null;

                const paymentMode = selectedPaymentMethods[table.id] || 'Cash';

                return (
                  <div
                    key={table.id}
                    className={`bg-white rounded-2xl shadow-sm overflow-hidden border transition-all ${
                      isClosed ? 'border-green-300 opacity-75' : 'border-gray-100 hover:shadow-md'
                    }`}
                  >
                    {/* Header */}
                    <div className="flex items-center justify-between px-5 py-3.5 bg-gray-50/80 border-b border-gray-100">
                      <div>
                        <h3 className="font-extrabold text-base text-gray-800">Table {table.number}</h3>
                        <p className="text-xs font-mono text-gray-400">{bill.orderId}</p>
                      </div>
                      {isClosed ? (
                        <span className="inline-flex items-center gap-1 text-xs font-bold text-green-700 bg-green-100 px-3 py-1 rounded-full">
                          <Check size={13} /> Settled ({paymentMode})
                        </span>
                      ) : (
                        <span className="text-xs font-bold text-amber-700 bg-amber-100 px-2.5 py-1 rounded-full">
                          Dining
                        </span>
                      )}
                    </div>

                    {/* Item list */}
                    <div className="px-5 py-4 space-y-2 max-h-48 overflow-y-auto divide-y divide-gray-50">
                      {bill.items.map((item) => (
                        <div key={item.menuItemId} className="flex justify-between items-center text-sm pt-1.5 first:pt-0">
                          <div>
                            <span className="text-gray-800 font-medium">{item.name}</span>
                            <span className="text-xs text-gray-400 ml-1.5 font-mono">x{item.quantity}</span>
                          </div>
                          <span className="font-semibold text-gray-700">{formatCurrency(item.price * item.quantity)}</span>
                        </div>
                      ))}
                    </div>

                    {/* Breakdown */}
                    <div className="px-5 py-3 bg-gray-50/50 border-t border-gray-100 space-y-1.5 text-sm">
                      <div className="flex justify-between text-gray-500 text-xs">
                        <span>Subtotal</span>
                        <span className="font-medium">{formatCurrency(bill.subtotal)}</span>
                      </div>
                      <div className="flex justify-between text-gray-500 text-xs">
                        <span>GST (5%)</span>
                        <span className="font-medium">{formatCurrency(bill.tax)}</span>
                      </div>
                      <div className="flex justify-between font-extrabold text-gray-900 text-base pt-2 border-t border-gray-200">
                        <span>Total Due</span>
                        <span className="text-orange-600">{formatCurrency(bill.total)}</span>
                      </div>
                    </div>

                    {/* Actions and Payment Mode */}
                    {!isClosed ? (
                      <div className="p-4 bg-white border-t border-gray-100 space-y-3">
                        <div>
                          <label className="text-[11px] font-bold uppercase tracking-wider text-gray-400 block mb-1.5">
                            Payment Method
                          </label>
                          <div className="grid grid-cols-3 gap-1.5 text-xs">
                            {(['Cash', 'UPI', 'Card'] as const).map((method) => (
                              <button
                                key={method}
                                type="button"
                                onClick={() =>
                                  setSelectedPaymentMethods((prev) => ({
                                    ...prev,
                                    [table.id]: method,
                                  }))
                                }
                                className={`py-1.5 px-2 rounded-lg font-bold border transition-all flex items-center justify-center gap-1 ${
                                  paymentMode === method
                                    ? 'bg-orange-500 border-orange-500 text-white shadow-sm'
                                    : 'border-gray-200 text-gray-600 hover:bg-gray-50'
                                }`}
                              >
                                {method === 'Cash' && <DollarSign size={12} />}
                                {method === 'UPI' && <QrCode size={12} />}
                                {method === 'Card' && <CreditCard size={12} />}
                                {method}
                              </button>
                            ))}
                          </div>
                        </div>

                        <div className="flex gap-2">
                          <button
                            onClick={() => handlePrint(bill, paymentMode)}
                            className="flex-1 inline-flex items-center justify-center gap-1.5 border border-gray-200 text-gray-700 hover:bg-gray-50 font-semibold text-xs py-2.5 rounded-xl transition-colors shadow-sm"
                          >
                            <Printer size={14} /> Print Receipt
                          </button>
                          <button
                            onClick={() => handleCloseTable(table.id, bill)}
                            className="flex-1 inline-flex items-center justify-center gap-1.5 bg-green-600 hover:bg-green-700 text-white font-semibold text-xs py-2.5 rounded-xl transition-colors shadow-sm"
                          >
                            <CheckCircle size={14} /> Settle & Close
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="p-4 bg-green-50/50 border-t border-green-100 flex items-center justify-between">
                        <span className="text-xs text-green-700 font-medium">Table marked clean & ready.</span>
                        <button
                          onClick={() => handlePrint(bill, paymentMode)}
                          className="inline-flex items-center gap-1 text-xs font-bold text-gray-700 hover:text-black"
                        >
                          <Printer size={13} /> Re-print
                        </button>
                      </div>
                    )}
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
          <div className="p-4 border-b border-gray-100 flex items-center justify-between">
            <h3 className="font-bold text-gray-800 text-sm">Settled Bills Record</h3>
            <div className="relative">
              <Search size={14} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-gray-400" />
              <input
                type="text"
                placeholder="Search table or order..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-8 pr-3 py-1.5 text-xs border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-orange-400"
              />
            </div>
          </div>

          {settledBills.length === 0 ? (
            <div className="text-center py-12 text-gray-400">
              <p className="text-sm font-medium">No closed bills recorded in this session yet.</p>
              <p className="text-xs text-gray-400 mt-1">When you settle an active table, its receipt record will appear here.</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="bg-gray-50 text-gray-500 font-bold uppercase tracking-wider border-b border-gray-100">
                  <tr>
                    <th className="px-4 py-3">Order ID</th>
                    <th className="px-4 py-3">Table</th>
                    <th className="px-4 py-3">Items Count</th>
                    <th className="px-4 py-3">Payment Method</th>
                    <th className="px-4 py-3">Time</th>
                    <th className="px-4 py-3">Total Amount</th>
                    <th className="px-4 py-3 text-right">Receipt</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-50">
                  {settledBills
                    .filter((b) => 
                      b.orderId.toLowerCase().includes(searchTerm.toLowerCase()) || 
                      b.tableNumber.toString().includes(searchTerm)
                    )
                    .map((b) => (
                      <tr key={b.orderId} className="hover:bg-gray-50">
                        <td className="px-4 py-3 font-mono font-medium text-gray-600">{b.orderId}</td>
                        <td className="px-4 py-3 font-bold text-gray-800">Table {b.tableNumber}</td>
                        <td className="px-4 py-3 text-gray-600">{b.items.length} items</td>
                        <td className="px-4 py-3">
                          <span className="inline-flex items-center gap-1 font-semibold text-gray-700 bg-gray-100 px-2 py-0.5 rounded-full">
                            {b.paymentMethod}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-gray-500">{b.settledAtTimeStr}</td>
                        <td className="px-4 py-3 font-bold text-gray-900">{formatCurrency(b.total)}</td>
                        <td className="px-4 py-3 text-right">
                          <button
                            onClick={() => handlePrint(b, b.paymentMethod)}
                            className="inline-flex items-center gap-1 text-orange-600 hover:text-orange-700 font-semibold"
                          >
                            <Printer size={13} /> Print
                          </button>
                        </td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
