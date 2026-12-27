'use client';

import { useState, useEffect, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import {
  fetchTables,
  fetchCategories,
  fetchMenuItems,
  createOrder,
  getAdminProfile,
  normalizeMenuItem,
} from '@/lib/api';
import { getSocket } from '@/lib/socket';
import type { Table, CategoryRecord, MenuItem, CartItem } from '@/types';
import { formatCurrency, calcTax } from '@/lib/utils';
import {
  Search,
  Plus,
  Minus,
  Send,
  Loader2,
  AlertCircle,
  CheckCircle2,
  ShoppingBag,
} from 'lucide-react';

export default function AdminTakeOrderPage() {
  const router = useRouter();
  const [tables, setTables] = useState<Table[]>([]);
  const [categories, setCategories] = useState<CategoryRecord[]>([]);
  const [menuItems, setMenuItems] = useState<MenuItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [selectedTableNo, setSelectedTableNo] = useState<number | null>(null);
  const [activeCategory, setActiveCategory] = useState<string>('All');
  const [search, setSearch] = useState('');
  const [cart, setCart] = useState<CartItem[]>([]);
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [createdOrderNumber, setCreatedOrderNumber] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    let storeId: string | undefined;

    Promise.all([
      fetchTables(),
      fetchCategories(),
      fetchMenuItems({ inStock: true }),
      getAdminProfile().catch(() => null),
    ])
      .then(([t, c, m, profile]) => {
        if (!active) return;
        storeId = profile?.storeId || profile?.store?.id;
        setTables(t);
        setCategories(c);
        setMenuItems(m);
        if (t.length > 0) setSelectedTableNo(t[0].number);
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : 'Failed to load store menu');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    const socket = getSocket();
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const onMenuStockUpdated = (rawItem: any) => {
      if (!rawItem?.id) return;
      if (storeId && rawItem.storeId && rawItem.storeId !== storeId) return;
      const normalized = normalizeMenuItem(rawItem);
      setMenuItems((prev) => {
        if (normalized.isOutOfStock) {
          return prev.filter((m) => m.id !== normalized.id);
        }
        const exists = prev.some((m) => m.id === normalized.id);
        return exists
          ? prev.map((m) => (m.id === normalized.id ? normalized : m))
          : [normalized, ...prev];
      });
      if (normalized.isOutOfStock) {
        setCart((prev) => prev.filter((c) => c.menuItem.id !== normalized.id));
      }
    };

    socket.on('menu_stock_updated', onMenuStockUpdated);

    return () => {
      active = false;
      socket.off('menu_stock_updated', onMenuStockUpdated);
    };
  }, []);

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    return menuItems.filter((item) => {
      const catOk = activeCategory === 'All' || item.category === activeCategory;
      const searchOk = !q || item.name.toLowerCase().includes(q);
      return catOk && searchOk;
    });
  }, [menuItems, activeCategory, search]);

  const addToCart = (item: MenuItem) => {
    setCart((prev) => {
      const existing = prev.find((c) => c.menuItem.id === item.id);
      if (existing) {
        return prev.map((c) => (c.menuItem.id === item.id ? { ...c, quantity: c.quantity + 1 } : c));
      }
      return [...prev, { menuItem: item, quantity: 1 }];
    });
  };

  const removeFromCart = (itemId: string) => {
    setCart((prev) => {
      const existing = prev.find((c) => c.menuItem.id === itemId);
      if (!existing) return prev;
      if (existing.quantity <= 1) return prev.filter((c) => c.menuItem.id !== itemId);
      return prev.map((c) => (c.menuItem.id === itemId ? { ...c, quantity: c.quantity - 1 } : c));
    });
  };

  const getQty = (itemId: string) => cart.find((c) => c.menuItem.id === itemId)?.quantity ?? 0;

  const subtotal = cart.reduce((sum, ci) => sum + ci.menuItem.price * ci.quantity, 0);
  const tax = calcTax(subtotal);
  const total = subtotal + tax;

  const handleSubmitOrder = async () => {
    if (!selectedTableNo || cart.length === 0 || submitting) return;
    setSubmitting(true);
    setCreatedOrderNumber(null);
    try {
      const generalNote = notes.trim();
      const created = await createOrder({
        tableId: String(selectedTableNo),
        items: cart.map((ci, idx) => ({
          menuItemId: ci.menuItem.id,
          name: ci.menuItem.name,
          price: ci.menuItem.price,
          quantity: ci.quantity,
          notes: idx === 0 && generalNote ? generalNote : undefined,
        })),
      });
      setCreatedOrderNumber(created.orderNumber);
      setCart([]);
      setNotes('');
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Failed to submit order');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="text-center py-16 text-gray-400 flex flex-col items-center">
        <Loader2 size={30} className="animate-spin text-orange-500 mb-2" />
        <p className="text-sm">Loading menu &amp; tables...</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="bg-red-50 border border-red-200 text-red-700 rounded-xl p-4 text-sm flex items-center gap-2">
        <AlertCircle size={16} /> {error}
      </div>
    );
  }

  return (
    <div className={cart.length > 0 ? 'pb-24 lg:pb-0' : ''}>
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6">
        <div>
          <h2 className="text-xl sm:text-2xl font-bold text-gray-800">Take Table Order</h2>
          <p className="text-sm text-gray-500 mt-0.5">
            Select a table, add items, and send the order straight to the kitchen.
          </p>
        </div>
        <button
          onClick={() => router.push('/admin/orders')}
          className="self-start sm:self-auto text-xs font-semibold bg-white border border-gray-200 hover:bg-gray-50 text-gray-700 px-3.5 py-2 rounded-lg shadow-sm"
        >
          View Live Orders →
        </button>
      </div>

      {createdOrderNumber && (
        <div className="bg-green-50 border border-green-200 text-green-800 rounded-xl p-4 mb-6 flex items-center justify-between text-sm">
          <span className="flex items-center gap-2 font-semibold">
            <CheckCircle2 size={18} className="text-green-600" />
            Order {createdOrderNumber} sent to kitchen for Table {selectedTableNo}!
          </span>
          <button
            onClick={() => setCreatedOrderNumber(null)}
            className="text-xs font-bold text-green-700 hover:underline"
          >
            Dismiss
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
        {/* Left: Table Picker + Menu */}
        <div className="lg:col-span-2 space-y-5">
          {/* Table Selector */}
          <div className="bg-white rounded-xl shadow-sm p-4 border border-gray-100">
            <label className="block text-xs font-bold uppercase tracking-wider text-gray-400 mb-2.5">
              1. Select Table
            </label>
            <div className="grid grid-cols-2 min-[380px]:grid-cols-3 sm:grid-cols-4 md:grid-cols-6 gap-2">
              {tables.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setSelectedTableNo(t.number)}
                  className={`py-2.5 px-2 rounded-xl text-xs font-bold border transition-all ${
                    selectedTableNo === t.number
                      ? 'bg-orange-500 border-orange-500 text-white shadow-sm'
                      : 'bg-gray-50 border-gray-200 text-gray-700 hover:bg-orange-50'
                  }`}
                >
                  Table {t.number}
                </button>
              ))}
            </div>
          </div>

          {/* Search & Category Filter */}
          <div className="bg-white rounded-xl shadow-sm p-4 border border-gray-100 space-y-3">
            <div className="relative">
              <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
              <input
                type="text"
                placeholder="Search dishes..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="w-full pl-9 pr-3 py-2 text-base sm:text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-orange-400"
              />
            </div>
            <div className="flex flex-wrap gap-1.5">
              <button
                onClick={() => setActiveCategory('All')}
                className={`px-3 py-1 rounded-full text-xs font-semibold ${
                  activeCategory === 'All'
                    ? 'bg-orange-500 text-white'
                    : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                }`}
              >
                All
              </button>
              {categories.map((cat) => (
                <button
                  key={cat.id}
                  onClick={() => setActiveCategory(cat.name)}
                  className={`px-3 py-1 rounded-full text-xs font-semibold ${
                    activeCategory === cat.name
                      ? 'bg-orange-500 text-white'
                      : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                  }`}
                >
                  {cat.name}
                </button>
              ))}
            </div>
          </div>

          {/* Menu Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {filteredItems.map((item) => {
              const qty = getQty(item.id);
              return (
                <div
                  key={item.id}
                  className="bg-white rounded-xl shadow-sm p-4 border border-gray-100 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span
                        className={`w-2.5 h-2.5 rounded-full flex-shrink-0 ${
                          item.isVeg ? 'bg-green-500' : 'bg-red-500'
                        }`}
                      />
                      <h4 className="font-semibold text-sm text-gray-800 truncate">{item.name}</h4>
                    </div>
                    <p className="text-xs text-gray-400 mt-0.5">{item.category}</p>
                    <p className="text-sm font-bold text-orange-600 mt-1">{formatCurrency(item.price)}</p>
                  </div>

                  {qty === 0 ? (
                    <button
                      onClick={() => addToCart(item)}
                      className="bg-orange-50 hover:bg-orange-100 text-orange-600 border border-orange-200 font-bold text-xs px-3 py-1.5 rounded-lg"
                    >
                      + Add
                    </button>
                  ) : (
                    <div className="flex items-center gap-2 bg-orange-500 text-white px-2 py-1 rounded-lg">
                      <button onClick={() => removeFromCart(item.id)} className="p-0.5">
                        <Minus size={12} />
                      </button>
                      <span className="text-xs font-bold w-4 text-center">{qty}</span>
                      <button onClick={() => addToCart(item)} className="p-0.5">
                        <Plus size={12} />
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Right: Order Ticket Summary */}
        <div id="order-ticket-panel" className="bg-white rounded-xl shadow-sm p-5 border border-gray-100 lg:sticky lg:top-6">
          <h3 className="font-bold text-gray-800 flex items-center gap-2 pb-3 border-b border-gray-100">
            <ShoppingBag size={18} className="text-orange-500" />
            Order Ticket {selectedTableNo ? `• Table ${selectedTableNo}` : ''}
          </h3>

          {cart.length === 0 ? (
            <p className="text-xs text-gray-400 py-10 text-center">
              Tap &quot;+ Add&quot; on menu items to build the order.
            </p>
          ) : (
            <>
              <div className="py-3 space-y-2.5 divide-y divide-gray-50 max-h-64 overflow-y-auto">
                {cart.map(({ menuItem, quantity }) => (
                  <div key={menuItem.id} className="flex items-center justify-between pt-2 first:pt-0 text-sm">
                    <div className="min-w-0 pr-2">
                      <p className="font-medium text-gray-800 truncate">{menuItem.name}</p>
                      <p className="text-xs text-gray-400">{formatCurrency(menuItem.price)} × {quantity}</p>
                    </div>
                    <span className="font-semibold text-gray-800">
                      {formatCurrency(menuItem.price * quantity)}
                    </span>
                  </div>
                ))}
              </div>

              <div className="pt-3 border-t border-gray-100">
                <label className="block text-xs font-semibold text-gray-500 mb-1">
                  Kitchen Notes (Optional)
                </label>
                <input
                  type="text"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="e.g. Less spicy, serve starter first"
                  className="w-full px-3 py-2 text-base sm:text-xs border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-orange-400"
                />
              </div>

              <div className="bg-gray-50 rounded-xl p-3 mt-4 space-y-1 text-xs">
                <div className="flex justify-between text-gray-500">
                  <span>Subtotal</span>
                  <span>{formatCurrency(subtotal)}</span>
                </div>
                <div className="flex justify-between text-gray-500">
                  <span>GST (5%)</span>
                  <span>{formatCurrency(tax)}</span>
                </div>
                <div className="flex justify-between font-bold text-gray-900 text-sm pt-1 border-t border-gray-200">
                  <span>Total</span>
                  <span className="text-orange-600">{formatCurrency(total)}</span>
                </div>
              </div>

              <button
                onClick={handleSubmitOrder}
                disabled={submitting || !selectedTableNo}
                className="w-full mt-4 bg-orange-500 hover:bg-orange-600 disabled:opacity-60 text-white font-bold py-3 rounded-xl text-sm flex items-center justify-center gap-2 shadow-sm"
              >
                {submitting ? <Loader2 size={16} className="animate-spin" /> : <Send size={15} />}
                Send Order to Kitchen
              </button>
            </>
          )}
        </div>
      </div>

      {/* Mobile & Tablet Floating Jump-to-Ticket Bar (< lg) */}
      {cart.length > 0 && (
        <div className="lg:hidden fixed bottom-[max(1rem,env(safe-area-inset-bottom))] inset-x-3 sm:inset-x-6 z-30">
          <button
            type="button"
            onClick={() => document.getElementById('order-ticket-panel')?.scrollIntoView({ behavior: 'smooth' })}
            className="w-full bg-gray-900 text-white rounded-2xl px-4 py-3 shadow-xl border border-gray-800 flex items-center justify-between text-xs sm:text-sm font-bold"
          >
            <span>
              {cart.reduce((s, c) => s + c.quantity, 0)} item(s) • Table {selectedTableNo ?? '?'}
            </span>
            <span className="bg-orange-500 text-white px-3 py-1 rounded-xl font-extrabold">
              Review {formatCurrency(total)} ↓
            </span>
          </button>
        </div>
      )}
    </div>
  );
}
