'use client';

import { useState } from 'react';
import { mockOrders, mockTables } from '@/lib/mockData';
import type { Bill } from '@/types';
import { formatCurrency, calcTax } from '@/lib/utils';
import { Printer, CheckCircle } from 'lucide-react';

export default function AdminBillingPage() {
  const [closedTables, setClosedTables] = useState<Set<string>>(new Set());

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

  const handlePrint = (bill: Omit<Bill, 'generatedAt'>) => {
    const now = new Date();
    const printContent = `
      DigiMenu Cafe
      -------------------------
      Table: ${bill.tableNumber}
      Order: ${bill.orderId}
      Date: ${now.toLocaleString()}
      -------------------------
      ${bill.items.map((i) => `${i.name} x${i.quantity}  ${formatCurrency(i.price * i.quantity)}`).join('\n')}
      -------------------------
      Subtotal: ${formatCurrency(bill.subtotal)}
      Tax (5%): ${formatCurrency(bill.tax)}
      TOTAL:    ${formatCurrency(bill.total)}
      -------------------------
      Thank you for visiting!
    `;
    const win = window.open('', '_blank');
    if (win) {
      win.document.write(`<pre style="font-family:monospace;font-size:14px;padding:20px">${printContent}</pre>`);
      win.print();
    }
  };

  const handleCloseTable = (tableId: string) => {
    setClosedTables((prev) => new Set(prev).add(tableId));
  };

  return (
    <div>
      <h2 className="text-2xl font-bold text-gray-800 mb-1">Billing</h2>
      <p className="text-sm text-gray-500 mb-6">Generate bills and check out tables.</p>

      {occupiedTables.length === 0 ? (
        <div className="text-center py-16 text-gray-400">
          <p className="text-lg font-medium">No occupied tables</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {occupiedTables.map((table) => {
            const bill = generateBill(table.id, table.currentOrderId!);
            const isClosed = closedTables.has(table.id);
            if (!bill) return null;

            return (
              <div
                key={table.id}
                className={`bg-white rounded-xl shadow-sm overflow-hidden border ${isClosed ? 'border-green-300 opacity-70' : 'border-gray-100'}`}
              >
                {/* Header */}
                <div className="flex items-center justify-between px-5 py-3 bg-gray-50 border-b">
                  <div>
                    <h3 className="font-bold text-gray-800">Table {table.number}</h3>
                    <p className="text-xs text-gray-400">{bill.orderId}</p>
                  </div>
                  {isClosed && (
                    <span className="flex items-center gap-1 text-xs font-medium text-green-600">
                      <CheckCircle size={14} /> Closed
                    </span>
                  )}
                </div>

                {/* Items */}
                <div className="px-5 py-4 space-y-1.5">
                  {bill.items.map((item) => (
                    <div key={item.menuItemId} className="flex justify-between text-sm">
                      <span className="text-gray-600">{item.name} × {item.quantity}</span>
                      <span className="font-medium">{formatCurrency(item.price * item.quantity)}</span>
                    </div>
                  ))}
                </div>

                {/* Totals */}
                <div className="px-5 py-3 bg-gray-50 border-t space-y-1 text-sm">
                  <div className="flex justify-between text-gray-500">
                    <span>Subtotal</span>
                    <span>{formatCurrency(bill.subtotal)}</span>
                  </div>
                  <div className="flex justify-between text-gray-500">
                    <span>Tax (5%)</span>
                    <span>{formatCurrency(bill.tax)}</span>
                  </div>
                  <div className="flex justify-between font-bold text-gray-800 text-base pt-1 border-t border-gray-200">
                    <span>Total</span>
                    <span>{formatCurrency(bill.total)}</span>
                  </div>
                </div>

                {/* Actions */}
                {!isClosed && (
                  <div className="px-5 py-3 flex gap-2">
                    <button
                      onClick={() => handlePrint(bill)}
                      className="flex-1 inline-flex items-center justify-center gap-2 border border-gray-300 text-gray-700 hover:bg-gray-50 font-medium text-sm px-3 py-2 rounded-lg transition-colors"
                    >
                      <Printer size={15} /> Print Bill
                    </button>
                    <button
                      onClick={() => handleCloseTable(table.id)}
                      className="flex-1 inline-flex items-center justify-center gap-2 bg-green-500 hover:bg-green-600 text-white font-medium text-sm px-3 py-2 rounded-lg transition-colors"
                    >
                      <CheckCircle size={15} /> Close Table
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
