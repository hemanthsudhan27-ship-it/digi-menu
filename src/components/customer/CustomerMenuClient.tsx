'use client';

import { useState } from 'react';
import { mockMenuItems } from '@/lib/mockData';
import { MenuItem, CartItem, Category } from '@/types';
import { formatCurrency, generateId } from '@/lib/utils';
import { ShoppingCart, Plus, Minus, X, CheckCircle } from 'lucide-react';

const categories: Category[] = ['Beverages', 'Starters', 'Main Course', 'Desserts', 'Snacks', 'Specials'];

interface Props {
  tableId: string;
}

export default function CustomerMenuClient({ tableId }: Props) {
  const [cart, setCart] = useState<CartItem[]>([]);
  const [cartOpen, setCartOpen] = useState(false);
  const [activeCategory, setActiveCategory] = useState<Category | 'All'>('All');
  const [orderPlaced, setOrderPlaced] = useState(false);

  const availableItems = mockMenuItems.filter((i) => !i.isOutOfStock);

  const displayItems =
    activeCategory === 'All'
      ? availableItems
      : availableItems.filter((i) => i.category === activeCategory);

  const cartTotal = cart.reduce((acc, ci) => acc + ci.menuItem.price * ci.quantity, 0);
  const cartCount = cart.reduce((acc, ci) => acc + ci.quantity, 0);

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

  const removeFromCart = (itemId: string) => {
    setCart((prev) => {
      const existing = prev.find((ci) => ci.menuItem.id === itemId);
      if (!existing) return prev;
      if (existing.quantity === 1) return prev.filter((ci) => ci.menuItem.id !== itemId);
      return prev.map((ci) =>
        ci.menuItem.id === itemId ? { ...ci, quantity: ci.quantity - 1 } : ci
      );
    });
  };

  const getCartQty = (itemId: string) =>
    cart.find((ci) => ci.menuItem.id === itemId)?.quantity ?? 0;

  const placeOrder = () => {
    if (cart.length === 0) return;
    // In production: POST to backend API
    console.log('Order placed:', {
      id: generateId('order'),
      tableId,
      items: cart.map((ci) => ({
        menuItemId: ci.menuItem.id,
        name: ci.menuItem.name,
        price: ci.menuItem.price,
        quantity: ci.quantity,
      })),
      totalAmount: cartTotal,
    });
    setOrderPlaced(true);
    setCart([]);
    setCartOpen(false);
  };

  if (orderPlaced) {
    return (
      <div className="min-h-screen bg-orange-50 flex flex-col items-center justify-center p-6 text-center">
        <CheckCircle size={64} className="text-green-500 mb-4" />
        <h1 className="text-2xl font-bold text-gray-800">Order Placed! 🎉</h1>
        <p className="text-gray-500 mt-2">
          Your order for <strong>Table {tableId}</strong> has been sent to the kitchen.
        </p>
        <button
          onClick={() => setOrderPlaced(false)}
          className="mt-6 bg-orange-500 text-white font-semibold px-6 py-2.5 rounded-lg hover:bg-orange-600 transition-colors"
        >
          Order More
        </button>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 pb-24">
      {/* Header */}
      <header className="sticky top-0 z-30 bg-white shadow-sm px-4 py-3 flex items-center justify-between">
        <div>
          <h1 className="text-lg font-bold text-gray-800">☕ DigiMenu</h1>
          <p className="text-xs text-gray-500">Table {tableId}</p>
        </div>
        <button
          onClick={() => setCartOpen(true)}
          className="relative bg-orange-500 text-white px-4 py-2 rounded-full text-sm font-semibold flex items-center gap-2 hover:bg-orange-600 transition-colors"
        >
          <ShoppingCart size={16} />
          Cart
          {cartCount > 0 && (
            <span className="absolute -top-1.5 -right-1.5 bg-red-500 text-white text-xs font-bold w-5 h-5 rounded-full flex items-center justify-center">
              {cartCount}
            </span>
          )}
        </button>
      </header>

      {/* Category Tabs */}
      <div className="sticky top-14 z-20 bg-white border-b overflow-x-auto">
        <div className="flex gap-1 px-3 py-2 w-max">
          {(['All', ...categories] as (Category | 'All')[]).map((cat) => (
            <button
              key={cat}
              onClick={() => setActiveCategory(cat)}
              className={`px-3 py-1.5 text-xs font-medium rounded-full whitespace-nowrap transition-colors
                ${activeCategory === cat
                  ? 'bg-orange-500 text-white'
                  : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                }`}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      {/* Menu Items */}
      <div className="px-4 py-4 grid grid-cols-1 sm:grid-cols-2 gap-4">
        {displayItems.map((item) => {
          const qty = getCartQty(item.id);
          return (
            <div key={item.id} className="bg-white rounded-xl shadow-sm p-4 flex gap-3">
              {/* Info */}
              <div className="flex-1">
                <div className="flex items-start gap-2 mb-1">
                  <span className={`mt-0.5 w-3 h-3 border-2 rounded-sm flex-shrink-0
                    ${item.isVeg ? 'border-green-600' : 'border-red-600'}`}>
                    <span className={`block w-1.5 h-1.5 m-0.5 rounded-full
                      ${item.isVeg ? 'bg-green-600' : 'bg-red-600'}`} />
                  </span>
                  <h3 className="font-semibold text-gray-800 text-sm leading-tight">{item.name}</h3>
                </div>
                <p className="text-xs text-gray-400 mb-2 line-clamp-2">{item.description}</p>
                <p className="text-sm font-bold text-orange-600">{formatCurrency(item.price)}</p>
              </div>

              {/* Add to Cart */}
              <div className="flex flex-col items-center justify-end gap-2">
                {qty === 0 ? (
                  <button
                    onClick={() => addToCart(item)}
                    className="bg-orange-500 hover:bg-orange-600 text-white text-xs font-semibold px-3 py-1.5 rounded-lg transition-colors"
                  >
                    Add
                  </button>
                ) : (
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => removeFromCart(item.id)}
                      className="w-7 h-7 rounded-full bg-orange-100 text-orange-600 flex items-center justify-center hover:bg-orange-200"
                    >
                      <Minus size={12} />
                    </button>
                    <span className="text-sm font-bold w-4 text-center">{qty}</span>
                    <button
                      onClick={() => addToCart(item)}
                      className="w-7 h-7 rounded-full bg-orange-500 text-white flex items-center justify-center hover:bg-orange-600"
                    >
                      <Plus size={12} />
                    </button>
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Cart Slide-over */}
      {cartOpen && (
        <div className="fixed inset-0 z-50 flex justify-end">
          <div className="absolute inset-0 bg-black/40" onClick={() => setCartOpen(false)} />
          <div className="relative bg-white w-full max-w-sm flex flex-col h-full shadow-2xl">
            {/* Cart Header */}
            <div className="flex items-center justify-between px-5 py-4 border-b">
              <h2 className="font-bold text-lg text-gray-800">Your Cart</h2>
              <button onClick={() => setCartOpen(false)} className="text-gray-400 hover:text-gray-600">
                <X size={22} />
              </button>
            </div>

            {/* Cart Items */}
            <div className="flex-1 overflow-y-auto px-5 py-4 space-y-3">
              {cart.length === 0 ? (
                <p className="text-center text-gray-400 py-10">Your cart is empty</p>
              ) : (
                cart.map(({ menuItem, quantity }) => (
                  <div key={menuItem.id} className="flex items-center gap-3">
                    <div className="flex-1">
                      <p className="text-sm font-medium text-gray-800">{menuItem.name}</p>
                      <p className="text-xs text-gray-400">{formatCurrency(menuItem.price)} each</p>
                    </div>
                    <div className="flex items-center gap-2">
                      <button onClick={() => removeFromCart(menuItem.id)} className="w-6 h-6 rounded-full bg-gray-100 flex items-center justify-center hover:bg-gray-200">
                        <Minus size={10} />
                      </button>
                      <span className="text-sm font-bold w-4 text-center">{quantity}</span>
                      <button onClick={() => addToCart(menuItem)} className="w-6 h-6 rounded-full bg-orange-500 text-white flex items-center justify-center hover:bg-orange-600">
                        <Plus size={10} />
                      </button>
                    </div>
                    <p className="text-sm font-semibold w-16 text-right">
                      {formatCurrency(menuItem.price * quantity)}
                    </p>
                  </div>
                ))
              )}
            </div>

            {/* Cart Footer */}
            {cart.length > 0 && (
              <div className="px-5 py-4 border-t bg-gray-50">
                <div className="flex justify-between font-bold text-gray-800 mb-4">
                  <span>Total</span>
                  <span>{formatCurrency(cartTotal)}</span>
                </div>
                <button
                  onClick={placeOrder}
                  className="w-full bg-orange-500 hover:bg-orange-600 text-white font-bold py-3 rounded-xl transition-colors text-sm"
                >
                  Place Order for Table {tableId}
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
