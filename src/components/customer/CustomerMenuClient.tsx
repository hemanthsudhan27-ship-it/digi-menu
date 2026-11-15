'use client';

import { useState, useMemo } from 'react';
import { mockMenuItems } from '@/lib/mockData';
import { MenuItem, CartItem, Category, OrderItem } from '@/types';
import { formatCurrency, calcTax, generateId } from '@/lib/utils';
import {
  Search,
  ShoppingCart,
  Plus,
  Minus,
  X,
  CheckCircle2,
  Bell,
  Clock,
  Sparkles,
  Flame,
  ChevronRight,
  UtensilsCrossed,
  Receipt,
  RotateCcw,
  MessageSquare
} from 'lucide-react';

const categories: { name: Category; emoji: string }[] = [
  { name: 'Beverages', emoji: '☕' },
  { name: 'Starters', emoji: '🥟' },
  { name: 'Main Course', emoji: '🍝' },
  { name: 'Desserts', emoji: '🍰' },
  { name: 'Snacks', emoji: '🥪' },
  { name: 'Specials', emoji: '⭐' },
];

interface PlacedOrderSummary {
  orderId: string;
  items: OrderItem[];
  subtotal: number;
  tax: number;
  total: number;
  timestamp: string;
  cookingNotes?: string;
  status: 'Received' | 'Preparing' | 'Served';
}

interface Props {
  tableId: string;
}

export default function CustomerMenuClient({ tableId }: Props) {
  const [cart, setCart] = useState<CartItem[]>([]);
  const [cartOpen, setCartOpen] = useState(false);
  const [activeCategory, setActiveCategory] = useState<Category | 'All'>('All');
  const [dietaryFilter, setDietaryFilter] = useState<'All' | 'Veg' | 'NonVeg' | 'Bestseller'>('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [cookingInstructions, setCookingInstructions] = useState('');
  const [waiterCalledToast, setWaiterCalledToast] = useState<string | null>(null);
  const [activeSessionOrders, setActiveSessionOrders] = useState<PlacedOrderSummary[]>([]);
  const [viewingOrderStatus, setViewingOrderStatus] = useState(false);
  const [itemNoteModal, setItemNoteModal] = useState<{ item: MenuItem; currentNote: string } | null>(null);

  // Available items (in-stock)
  const availableItems = useMemo(() => mockMenuItems.filter((i) => !i.isOutOfStock), []);

  // Filtered items based on Category, Search query, and Dietary toggles
  const displayItems = useMemo(() => {
    return availableItems.filter((item) => {
      // Category match
      const matchesCategory = activeCategory === 'All' || item.category === activeCategory;

      // Search match
      const query = searchQuery.trim().toLowerCase();
      const matchesSearch =
        !query ||
        item.name.toLowerCase().includes(query) ||
        item.description.toLowerCase().includes(query) ||
        item.category.toLowerCase().includes(query) ||
        item.tags?.some((t) => t.toLowerCase().includes(query));

      // Dietary filter match
      let matchesDietary = true;
      if (dietaryFilter === 'Veg') matchesDietary = item.isVeg;
      if (dietaryFilter === 'NonVeg') matchesDietary = !item.isVeg;
      if (dietaryFilter === 'Bestseller') {
        matchesDietary = item.tags?.includes('bestseller') || item.tags?.includes('popular') || false;
      }

      return matchesCategory && matchesSearch && matchesDietary;
    });
  }, [availableItems, activeCategory, searchQuery, dietaryFilter]);

  // Cart calculations
  const cartSubtotal = cart.reduce((acc, ci) => acc + ci.menuItem.price * ci.quantity, 0);
  const cartTax = calcTax(cartSubtotal);
  const cartGrandTotal = cartSubtotal + cartTax;
  const totalItemCount = cart.reduce((acc, ci) => acc + ci.quantity, 0);

  // Add / increase quantity in cart
  const addToCart = (item: MenuItem) => {
    setCart((prev) => {
      const existing = prev.find((ci) => ci.menuItem.id === item.id);
      if (existing) {
        return prev.map((ci) =>
          ci.menuItem.id === item.id ? { ...ci, quantity: ci.quantity + 1 } : ci
        );
      }
      return [...prev, { menuItem: item, quantity: 1 }];
    });
  };

  // Decrease / remove from cart
  const removeFromCart = (itemId: string) => {
    setCart((prev) => {
      const existing = prev.find((ci) => ci.menuItem.id === itemId);
      if (!existing) return prev;
      if (existing.quantity <= 1) {
        return prev.filter((ci) => ci.menuItem.id !== itemId);
      }
      return prev.map((ci) =>
        ci.menuItem.id === itemId ? { ...ci, quantity: ci.quantity - 1 } : ci
      );
    });
  };

  // Update specific item note
  const updateItemNote = (itemId: string, note: string) => {
    setCart((prev) =>
      prev.map((ci) => (ci.menuItem.id === itemId ? { ...ci, notes: note } : ci))
    );
    setItemNoteModal(null);
  };

  const getCartQty = (itemId: string) =>
    cart.find((ci) => ci.menuItem.id === itemId)?.quantity ?? 0;

  const getCartItemNote = (itemId: string) =>
    cart.find((ci) => ci.menuItem.id === itemId)?.notes ?? '';

  // Trigger Waiter / Assistance Call
  const handleCallWaiter = (reason: string) => {
    setWaiterCalledToast(`Waiter alerted for ${reason} at Table ${tableId}!`);
    setTimeout(() => {
      setWaiterCalledToast(null);
    }, 3500);
  };

  // Place Order
  const handlePlaceOrder = () => {
    if (cart.length === 0) return;

    const orderId = generateId('ORD');
    const orderItems: OrderItem[] = cart.map((ci) => ({
      menuItemId: ci.menuItem.id,
      name: ci.menuItem.name,
      price: ci.menuItem.price,
      quantity: ci.quantity,
      notes: ci.notes,
    }));

    const newOrder: PlacedOrderSummary = {
      orderId,
      items: orderItems,
      subtotal: cartSubtotal,
      tax: cartTax,
      total: cartGrandTotal,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      cookingNotes: cookingInstructions.trim() || undefined,
      status: 'Received',
    };

    setActiveSessionOrders((prev) => [newOrder, ...prev]);
    setCart([]);
    setCookingInstructions('');
    setCartOpen(false);
    setViewingOrderStatus(true);
  };

  // Total session running bill
  const sessionTotal = activeSessionOrders.reduce((acc, o) => acc + o.total, 0);

  // If customer is reviewing active order status
  if (viewingOrderStatus && activeSessionOrders.length > 0) {
    const latestOrder = activeSessionOrders[0];
    return (
      <div className="min-h-screen bg-[#f8f9fa] flex flex-col items-center justify-start py-6 px-4">
        <div className="w-full max-w-md bg-white rounded-3xl shadow-sm border border-gray-100 overflow-hidden">
          {/* Header */}
          <div className="bg-gradient-to-br from-orange-500 to-amber-600 text-white p-6 text-center relative">
            <div className="w-14 h-14 bg-white/20 backdrop-blur-md rounded-2xl flex items-center justify-center mx-auto mb-3 shadow-inner">
              <CheckCircle2 size={32} className="text-white" />
            </div>
            <h1 className="text-2xl font-black tracking-tight">Order Confirmed!</h1>
            <p className="text-orange-100 text-xs mt-1">
              Sent directly to the kitchen • Table {tableId}
            </p>
            <div className="inline-block mt-3 bg-black/20 text-white font-mono text-xs px-3 py-1 rounded-full">
              Order ID: #{latestOrder.orderId}
            </div>
          </div>

          {/* Real-time Order Progress Stepper */}
          <div className="p-6 border-b border-gray-100 bg-gray-50/50">
            <h3 className="text-xs font-bold uppercase tracking-wider text-gray-400 mb-4 text-center">
              Kitchen Preparation Status
            </h3>
            
            <div className="relative flex justify-between items-center max-w-xs mx-auto">
              {/* Connecting line */}
              <div className="absolute top-1/2 left-0 right-0 h-1 bg-gray-200 -translate-y-1/2 z-0" />
              <div className="absolute top-1/2 left-0 w-1/2 h-1 bg-orange-500 -translate-y-1/2 z-0" />

              {/* Step 1 */}
              <div className="relative z-10 flex flex-col items-center">
                <div className="w-8 h-8 rounded-full bg-orange-500 text-white flex items-center justify-center text-xs font-bold shadow-md">
                  ✓
                </div>
                <span className="text-[10px] font-bold text-gray-700 mt-1">Received</span>
              </div>

              {/* Step 2 */}
              <div className="relative z-10 flex flex-col items-center">
                <div className="w-8 h-8 rounded-full bg-orange-500 text-white flex items-center justify-center text-xs font-bold shadow-md animate-pulse">
                  👨‍🍳
                </div>
                <span className="text-[10px] font-bold text-orange-600 mt-1">Preparing</span>
              </div>

              {/* Step 3 */}
              <div className="relative z-10 flex flex-col items-center">
                <div className="w-8 h-8 rounded-full bg-gray-200 text-gray-500 flex items-center justify-center text-xs font-bold">
                  🍽️
                </div>
                <span className="text-[10px] font-bold text-gray-400 mt-1">Served</span>
              </div>
            </div>
            
            <p className="text-xs text-center text-gray-500 mt-4 flex items-center justify-center gap-1.5">
              <Clock size={13} className="text-orange-500" />
              Estimated delivery time: <span className="font-bold text-gray-800">12 - 15 mins</span>
            </p>
          </div>

          {/* Itemized Order Details */}
          <div className="p-6 space-y-4">
            <div>
              <div className="flex justify-between items-center mb-2">
                <h4 className="text-xs font-bold uppercase tracking-wider text-gray-400">
                  Items in this order
                </h4>
                <span className="text-xs text-gray-400">{latestOrder.timestamp}</span>
              </div>
              <div className="divide-y divide-gray-50">
                {latestOrder.items.map((item, idx) => (
                  <div key={idx} className="py-2 flex justify-between items-center text-sm">
                    <div>
                      <span className="font-semibold text-gray-800">{item.name}</span>
                      <span className="text-xs text-gray-400 ml-1.5 font-mono">x{item.quantity}</span>
                      {item.notes && (
                        <p className="text-[11px] text-orange-600 italic">Note: {item.notes}</p>
                      )}
                    </div>
                    <span className="font-bold text-gray-700">
                      {formatCurrency(item.price * item.quantity)}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {/* Bill Summary */}
            <div className="bg-gray-50 rounded-2xl p-4 text-xs space-y-1.5">
              <div className="flex justify-between text-gray-500">
                <span>Subtotal</span>
                <span>{formatCurrency(latestOrder.subtotal)}</span>
              </div>
              <div className="flex justify-between text-gray-500">
                <span>GST (5%)</span>
                <span>{formatCurrency(latestOrder.tax)}</span>
              </div>
              <div className="flex justify-between text-sm font-black text-gray-900 pt-1.5 border-t border-gray-200">
                <span>Order Total</span>
                <span className="text-orange-600">{formatCurrency(latestOrder.total)}</span>
              </div>
            </div>

            {/* Assistance Quick Pills */}
            <div className="pt-2">
              <p className="text-[11px] font-bold uppercase tracking-wider text-gray-400 mb-2">
                Need immediate help?
              </p>
              <div className="grid grid-cols-3 gap-2 text-xs">
                <button
                  onClick={() => handleCallWaiter('Water Refill')}
                  className="py-2 px-2 bg-blue-50 text-blue-700 hover:bg-blue-100 rounded-xl font-semibold transition-colors flex items-center justify-center gap-1"
                >
                  💧 Water
                </button>
                <button
                  onClick={() => handleCallWaiter('Extra Cutlery / Napkins')}
                  className="py-2 px-2 bg-purple-50 text-purple-700 hover:bg-purple-100 rounded-xl font-semibold transition-colors flex items-center justify-center gap-1"
                >
                  🍴 Cutlery
                </button>
                <button
                  onClick={() => handleCallWaiter('Assistance')}
                  className="py-2 px-2 bg-orange-50 text-orange-700 hover:bg-orange-100 rounded-xl font-semibold transition-colors flex items-center justify-center gap-1"
                >
                  🛎️ Waiter
                </button>
              </div>
            </div>

            {/* Action Buttons */}
            <div className="pt-2 space-y-2">
              <button
                onClick={() => setViewingOrderStatus(false)}
                className="w-full bg-orange-500 hover:bg-orange-600 text-white font-bold py-3.5 rounded-2xl transition-all shadow-md flex items-center justify-center gap-2 text-sm"
              >
                <Plus size={16} /> Order More Items
              </button>
              <button
                onClick={() => handleCallWaiter('Final Bill Request')}
                className="w-full bg-gray-100 hover:bg-gray-200 text-gray-700 font-bold py-3 rounded-2xl transition-colors text-xs flex items-center justify-center gap-1.5"
              >
                <Receipt size={14} /> Request Final Bill ({formatCurrency(sessionTotal)})
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#f8f9fa] pb-32">
      {/* Toast Notification */}
      {waiterCalledToast && (
        <div className="fixed top-4 inset-x-4 max-w-sm mx-auto z-50 bg-gray-900 text-white text-xs font-semibold px-4 py-3 rounded-2xl shadow-xl flex items-center justify-between border border-gray-800 animate-in fade-in slide-in-from-top-4">
          <div className="flex items-center gap-2">
            <Bell size={15} className="text-orange-400 animate-bounce" />
            <span>{waiterCalledToast}</span>
          </div>
          <button onClick={() => setWaiterCalledToast(null)} className="text-gray-400 hover:text-white">
            <X size={14} />
          </button>
        </div>
      )}

      {/* Main Container - Optimized for mobile width & tablet centered */}
      <div className="max-w-xl mx-auto px-4 sm:px-6">
        {/* Top Header Card */}
        <header className="pt-4 pb-3">
          <div className="bg-white rounded-3xl p-4 shadow-sm border border-gray-100 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-orange-500 to-amber-500 text-white flex items-center justify-center font-black text-xl shadow-md shadow-orange-500/20">
                ☕
              </div>
              <div>
                <div className="flex items-center gap-1.5">
                  <h1 className="font-black text-gray-900 text-base tracking-tight leading-none">
                    DigiMenu Cafe
                  </h1>
                  <span className="w-2 h-2 rounded-full bg-green-500 animate-pulse" title="Kitchen Online" />
                </div>
                <div className="flex items-center gap-2 mt-1">
                  <span className="bg-orange-100 text-orange-800 font-extrabold text-[11px] px-2.5 py-0.5 rounded-full">
                    TABLE {tableId}
                  </span>
                  <span className="text-[11px] text-gray-400 font-medium">Contactless Dine-in</span>
                </div>
              </div>
            </div>

            {/* Quick Assistance Bell & Order History */}
            <div className="flex items-center gap-1.5">
              {activeSessionOrders.length > 0 && (
                <button
                  onClick={() => setViewingOrderStatus(true)}
                  title="View active table tab"
                  className="p-2.5 bg-orange-50 text-orange-600 hover:bg-orange-100 rounded-2xl transition-colors relative"
                >
                  <Receipt size={17} />
                  <span className="absolute -top-1 -right-1 w-2.5 h-2.5 bg-orange-600 rounded-full" />
                </button>
              )}
              <button
                onClick={() => handleCallWaiter('Assistance')}
                title="Call waiter to table"
                className="flex items-center gap-1 text-xs font-bold bg-gray-100 hover:bg-gray-200 text-gray-700 px-3 py-2 rounded-2xl transition-colors"
              >
                <Bell size={14} className="text-orange-500" />
                <span>Call Waiter</span>
              </button>
            </div>
          </div>
        </header>

        {/* Search Bar */}
        <div className="relative mb-3">
          <Search size={16} className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" />
          <input
            type="text"
            placeholder="Search food, beverages, desserts..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full bg-white pl-11 pr-10 py-3 text-sm rounded-2xl border border-gray-100 shadow-sm focus:outline-none focus:ring-2 focus:ring-orange-400 text-gray-800 placeholder-gray-400"
          />
          {searchQuery && (
            <button
              onClick={() => setSearchQuery('')}
              className="absolute right-3.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 p-1"
            >
              <X size={15} />
            </button>
          )}
        </div>

        {/* Dietary & Highlight Quick Filters */}
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-2 mb-3">
          <button
            onClick={() => setDietaryFilter('All')}
            className={`px-3.5 py-1.5 rounded-full text-xs font-bold whitespace-nowrap transition-all shadow-sm ${
              dietaryFilter === 'All'
                ? 'bg-gray-900 text-white'
                : 'bg-white text-gray-600 border border-gray-200 hover:bg-gray-50'
            }`}
          >
            All Items
          </button>
          <button
            onClick={() => setDietaryFilter('Veg')}
            className={`px-3.5 py-1.5 rounded-full text-xs font-bold whitespace-nowrap transition-all flex items-center gap-1.5 shadow-sm ${
              dietaryFilter === 'Veg'
                ? 'bg-green-600 text-white'
                : 'bg-white text-green-700 border border-green-200 hover:bg-green-50'
            }`}
          >
            <span className="w-2 h-2 rounded-full bg-green-500" /> Pure Veg
          </button>
          <button
            onClick={() => setDietaryFilter('NonVeg')}
            className={`px-3.5 py-1.5 rounded-full text-xs font-bold whitespace-nowrap transition-all flex items-center gap-1.5 shadow-sm ${
              dietaryFilter === 'NonVeg'
                ? 'bg-red-600 text-white'
                : 'bg-white text-red-700 border border-red-200 hover:bg-red-50'
            }`}
          >
            <span className="w-2 h-2 rounded-full bg-red-500" /> Non-Veg
          </button>
          <button
            onClick={() => setDietaryFilter('Bestseller')}
            className={`px-3.5 py-1.5 rounded-full text-xs font-bold whitespace-nowrap transition-all flex items-center gap-1 shadow-sm ${
              dietaryFilter === 'Bestseller'
                ? 'bg-amber-500 text-white'
                : 'bg-white text-amber-700 border border-amber-200 hover:bg-amber-50'
            }`}
          >
            <Sparkles size={12} /> Bestsellers
          </button>
        </div>

        {/* Sticky Category Navigation Pills */}
        <div className="sticky top-2 z-20 bg-[#f8f9fa]/95 backdrop-blur-md py-2 -mx-4 px-4 sm:mx-0 sm:px-0">
          <div className="flex gap-2 overflow-x-auto no-scrollbar">
            <button
              onClick={() => setActiveCategory('All')}
              className={`px-4 py-2 text-xs font-extrabold rounded-2xl whitespace-nowrap transition-all flex items-center gap-1.5 ${
                activeCategory === 'All'
                  ? 'bg-orange-500 text-white shadow-md shadow-orange-500/20'
                  : 'bg-white text-gray-700 border border-gray-100 hover:bg-gray-50'
              }`}
            >
              <span>🍽️</span>
              <span>All Menu</span>
            </button>
            {categories.map((cat) => {
              const count = availableItems.filter((i) => i.category === cat.name).length;
              return (
                <button
                  key={cat.name}
                  onClick={() => setActiveCategory(cat.name)}
                  className={`px-4 py-2 text-xs font-extrabold rounded-2xl whitespace-nowrap transition-all flex items-center gap-1.5 ${
                    activeCategory === cat.name
                      ? 'bg-orange-500 text-white shadow-md shadow-orange-500/20'
                      : 'bg-white text-gray-700 border border-gray-100 hover:bg-gray-50'
                  }`}
                >
                  <span>{cat.emoji}</span>
                  <span>{cat.name}</span>
                  <span
                    className={`text-[10px] px-1.5 py-0.2 rounded-full font-bold ${
                      activeCategory === cat.name ? 'bg-orange-600 text-white' : 'bg-gray-100 text-gray-400'
                    }`}
                  >
                    {count}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Menu Items List */}
        <div className="mt-2 space-y-3.5">
          {displayItems.length === 0 ? (
            <div className="text-center py-16 bg-white rounded-3xl p-6 border border-gray-100 mt-2">
              <UtensilsCrossed size={36} className="mx-auto text-gray-300 mb-2" />
              <h3 className="font-extrabold text-gray-800 text-sm">No items found</h3>
              <p className="text-xs text-gray-400 mt-1">Try changing category or clearing your search filter.</p>
              <button
                onClick={() => {
                  setSearchQuery('');
                  setDietaryFilter('All');
                  setActiveCategory('All');
                }}
                className="mt-3 text-xs font-bold text-orange-600 hover:underline flex items-center gap-1 mx-auto"
              >
                <RotateCcw size={12} /> Reset filters
              </button>
            </div>
          ) : (
            displayItems.map((item) => {
              const qty = getCartQty(item.id);
              const customNote = getCartItemNote(item.id);

              return (
                <div
                  key={item.id}
                  className="bg-white rounded-3xl p-4 shadow-sm border border-gray-100 flex gap-3.5 items-center justify-between transition-all hover:border-gray-200"
                >
                  {/* Left Info Column */}
                  <div className="flex-1 min-w-0 pr-1">
                    {/* Dietary badge & tags */}
                    <div className="flex items-center gap-1.5 mb-1.5 flex-wrap">
                      {/* Veg / Non-Veg Standard Food Symbol */}
                      <span
                        className={`w-4 h-4 border-2 rounded-sm flex items-center justify-center ${
                          item.isVeg ? 'border-green-600' : 'border-red-600'
                        }`}
                        title={item.isVeg ? 'Vegetarian' : 'Non-Vegetarian'}
                      >
                        <span
                          className={`w-2 h-2 rounded-full ${item.isVeg ? 'bg-green-600' : 'bg-red-600'}`}
                        />
                      </span>

                      {/* Tag Pills */}
                      {item.tags?.includes('bestseller') && (
                        <span className="text-[10px] font-black uppercase tracking-wider bg-amber-100 text-amber-800 px-2 py-0.5 rounded-full flex items-center gap-0.5">
                          <Sparkles size={9} /> Bestseller
                        </span>
                      )}
                      {item.tags?.includes('spicy') && (
                        <span className="text-[10px] font-black uppercase tracking-wider bg-red-100 text-red-800 px-2 py-0.5 rounded-full flex items-center gap-0.5">
                          <Flame size={9} /> Spicy
                        </span>
                      )}
                      {item.tags?.includes('chef special') && (
                        <span className="text-[10px] font-black uppercase tracking-wider bg-purple-100 text-purple-800 px-2 py-0.5 rounded-full">
                          ⭐ Special
                        </span>
                      )}
                    </div>

                    {/* Title */}
                    <h3 className="font-extrabold text-gray-900 text-sm sm:text-base leading-tight truncate">
                      {item.name}
                    </h3>

                    {/* Price */}
                    <p className="text-sm font-black text-gray-900 mt-1">
                      {formatCurrency(item.price)}
                    </p>

                    {/* Description */}
                    <p className="text-xs text-gray-500 mt-1 line-clamp-2 leading-relaxed">
                      {item.description}
                    </p>

                    {/* Note badge if already in cart */}
                    {qty > 0 && (
                      <button
                        onClick={() => setItemNoteModal({ item, currentNote: customNote })}
                        className="mt-2 inline-flex items-center gap-1 text-[11px] font-bold text-orange-600 hover:text-orange-700 bg-orange-50 px-2.5 py-1 rounded-lg"
                      >
                        <MessageSquare size={11} />
                        {customNote ? `Note: "${customNote}"` : 'Add note (e.g. less spicy)'}
                      </button>
                    )}
                  </div>

                  {/* Right Image & Add Stepper */}
                  <div className="flex flex-col items-center flex-shrink-0 relative">
                    <div className="w-24 h-24 sm:w-28 sm:h-28 rounded-2xl overflow-hidden bg-gray-100 shadow-sm relative">
                      {item.imageUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={item.imageUrl}
                          alt={item.name}
                          className="w-full h-full object-cover"
                          loading="lazy"
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center text-3xl bg-orange-50">
                          🍽️
                        </div>
                      )}
                    </div>

                    {/* Add / Stepper Button */}
                    <div className="mt-2 w-full flex justify-center">
                      {qty === 0 ? (
                        <button
                          onClick={() => addToCart(item)}
                          className="w-24 bg-white hover:bg-orange-50 text-orange-600 border border-orange-500 font-black text-xs py-1.5 rounded-xl shadow-sm transition-all active:scale-95 flex items-center justify-center gap-1"
                        >
                          <Plus size={13} /> ADD
                        </button>
                      ) : (
                        <div className="w-24 bg-orange-500 text-white rounded-xl flex items-center justify-between px-2 py-1 shadow-md shadow-orange-500/20">
                          <button
                            onClick={() => removeFromCart(item.id)}
                            className="p-1 text-white hover:bg-orange-600 rounded-lg active:scale-90"
                          >
                            <Minus size={13} />
                          </button>
                          <span className="font-black text-xs">{qty}</span>
                          <button
                            onClick={() => addToCart(item)}
                            className="p-1 text-white hover:bg-orange-600 rounded-lg active:scale-90"
                          >
                            <Plus size={13} />
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* Floating Bottom Cart Bar (Appears when cart has items) */}
      {cart.length > 0 && !cartOpen && (
        <div className="fixed bottom-4 inset-x-4 max-w-md mx-auto z-40 animate-in slide-in-from-bottom-4 duration-300">
          <div className="bg-gray-900 text-white rounded-3xl p-3.5 shadow-2xl flex items-center justify-between border border-gray-800">
            <div>
              <div className="flex items-center gap-2">
                <span className="bg-orange-500 text-white font-black text-[11px] px-2 py-0.5 rounded-full">
                  {totalItemCount} {totalItemCount === 1 ? 'ITEM' : 'ITEMS'}
                </span>
                <span className="font-extrabold text-base">{formatCurrency(cartSubtotal)}</span>
              </div>
              <p className="text-[10px] text-gray-400 mt-0.5">Plus taxes • Table {tableId}</p>
            </div>

            <button
              onClick={() => setCartOpen(true)}
              className="bg-orange-500 hover:bg-orange-600 active:scale-95 text-white font-extrabold text-xs px-5 py-2.5 rounded-2xl flex items-center gap-1.5 transition-all shadow-md shadow-orange-500/30"
            >
              <span>View Cart</span>
              <ChevronRight size={16} />
            </button>
          </div>
        </div>
      )}

      {/* Mobile Slide-Up Cart Bottom Sheet */}
      {cartOpen && (
        <div className="fixed inset-0 z-50 flex flex-col justify-end">
          {/* Backdrop */}
          <div
            className="absolute inset-0 bg-black/60 backdrop-blur-sm animate-in fade-in"
            onClick={() => setCartOpen(false)}
          />

          {/* Bottom Sheet Modal */}
          <div className="relative bg-white rounded-t-[32px] w-full max-w-lg mx-auto max-h-[88vh] flex flex-col shadow-2xl animate-in slide-in-from-bottom duration-200">
            {/* Sheet Handle */}
            <div className="pt-3 pb-1 flex justify-center">
              <div className="w-10 h-1 bg-gray-300 rounded-full" />
            </div>

            {/* Cart Header */}
            <div className="px-6 py-3 border-b border-gray-100 flex items-center justify-between">
              <div>
                <h2 className="font-black text-lg text-gray-900 leading-tight">Your Table Order</h2>
                <p className="text-xs text-gray-400">Reviewing items for Table {tableId}</p>
              </div>
              <button
                onClick={() => setCartOpen(false)}
                className="w-8 h-8 rounded-full bg-gray-100 text-gray-500 hover:bg-gray-200 flex items-center justify-center transition-colors"
              >
                <X size={18} />
              </button>
            </div>

            {/* Items Scrollable List */}
            <div className="flex-1 overflow-y-auto px-6 py-4 space-y-4">
              {cart.map(({ menuItem, quantity, notes }) => (
                <div key={menuItem.id} className="flex items-center justify-between gap-3">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span
                        className={`w-3 h-3 border rounded-xs flex items-center justify-center ${
                          menuItem.isVeg ? 'border-green-600' : 'border-red-600'
                        }`}
                      >
                        <span
                          className={`w-1.5 h-1.5 rounded-full ${menuItem.isVeg ? 'bg-green-600' : 'bg-red-600'}`}
                        />
                      </span>
                      <p className="text-sm font-bold text-gray-900 truncate">{menuItem.name}</p>
                    </div>
                    <p className="text-xs text-gray-400 mt-0.5">{formatCurrency(menuItem.price)} each</p>
                    {notes && <p className="text-[11px] text-orange-600 italic mt-0.5 font-medium">"{notes}"</p>}
                  </div>

                  {/* Quantity Controller */}
                  <div className="flex items-center gap-3 flex-shrink-0">
                    <div className="bg-orange-50 text-orange-700 border border-orange-200 rounded-xl flex items-center px-2 py-1">
                      <button
                        onClick={() => removeFromCart(menuItem.id)}
                        className="p-1 hover:text-orange-900"
                      >
                        <Minus size={12} />
                      </button>
                      <span className="font-bold text-xs w-6 text-center">{quantity}</span>
                      <button
                        onClick={() => addToCart(menuItem)}
                        className="p-1 hover:text-orange-900"
                      >
                        <Plus size={12} />
                      </button>
                    </div>
                    <span className="font-bold text-sm text-gray-900 w-16 text-right">
                      {formatCurrency(menuItem.price * quantity)}
                    </span>
                  </div>
                </div>
              ))}

              {/* Cooking Instructions Input Box */}
              <div className="pt-2">
                <label className="text-[11px] font-extrabold uppercase tracking-wider text-gray-400 block mb-1">
                  Special Cooking Instructions (Optional)
                </label>
                <input
                  type="text"
                  placeholder="e.g., Less spicy, no onion, make it extra hot..."
                  value={cookingInstructions}
                  onChange={(e) => setCookingInstructions(e.target.value)}
                  className="w-full text-xs px-3.5 py-2.5 rounded-xl border border-gray-200 focus:outline-none focus:ring-2 focus:ring-orange-400 text-gray-800"
                />
              </div>

              {/* Bill Details */}
              <div className="bg-gray-50 rounded-2xl p-4 space-y-2 text-xs border border-gray-100">
                <div className="flex justify-between text-gray-500">
                  <span>Item Subtotal</span>
                  <span>{formatCurrency(cartSubtotal)}</span>
                </div>
                <div className="flex justify-between text-gray-500">
                  <span>GST & Service (5%)</span>
                  <span>{formatCurrency(cartTax)}</span>
                </div>
                <div className="flex justify-between text-sm font-black text-gray-900 pt-2 border-t border-gray-200">
                  <span>Total Amount</span>
                  <span className="text-orange-600">{formatCurrency(cartGrandTotal)}</span>
                </div>
              </div>
            </div>

            {/* Bottom Place Order Button */}
            <div className="px-6 py-4 border-t border-gray-100 bg-white">
              <button
                onClick={handlePlaceOrder}
                className="w-full bg-orange-500 hover:bg-orange-600 active:scale-98 text-white font-extrabold py-4 rounded-2xl transition-all shadow-xl shadow-orange-500/25 flex items-center justify-between px-6 text-sm"
              >
                <span>Place Order • Table {tableId}</span>
                <span className="flex items-center gap-1 font-black">
                  {formatCurrency(cartGrandTotal)}
                  <ChevronRight size={18} />
                </span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Item Note Modal */}
      {itemNoteModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/50 backdrop-blur-xs" onClick={() => setItemNoteModal(null)} />
          <div className="relative bg-white rounded-3xl p-5 w-full max-w-sm shadow-2xl border border-gray-100 animate-in zoom-in-95">
            <h3 className="font-extrabold text-gray-900 text-sm mb-1">
              Add note for {itemNoteModal.item.name}
            </h3>
            <p className="text-xs text-gray-400 mb-3">Kitchen staff will see this with your order.</p>
            <input
              type="text"
              defaultValue={itemNoteModal.currentNote}
              placeholder="e.g. Less spicy, dressing on the side"
              id="item-specific-note"
              className="w-full text-xs px-3.5 py-2.5 rounded-xl border border-gray-200 focus:outline-none focus:ring-2 focus:ring-orange-400 text-gray-800 mb-3"
            />
            <div className="flex gap-2">
              <button
                onClick={() => setItemNoteModal(null)}
                className="flex-1 py-2 text-xs font-bold text-gray-500 hover:bg-gray-100 rounded-xl"
              >
                Cancel
              </button>
              <button
                onClick={() => {
                  const val = (document.getElementById('item-specific-note') as HTMLInputElement)?.value || '';
                  updateItemNote(itemNoteModal.item.id, val);
                }}
                className="flex-1 py-2 text-xs font-bold bg-orange-500 text-white rounded-xl shadow-sm"
              >
                Save Note
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
