'use client';

import { useState, useEffect, useCallback } from 'react';
import {
  fetchMenuItems,
  fetchCategories,
  createMenuItem,
  updateMenuItem,
  toggleMenuItemStock,
  deleteMenuItem,
  getAdminProfile,
  normalizeMenuItem,
} from '@/lib/api';
import { getSocket } from '@/lib/socket';
import type { MenuItem, CategoryRecord } from '@/types';
import { formatCurrency } from '@/lib/utils';
import { Plus, Pencil, Search, Filter, Trash2, X, Loader2, AlertCircle, Lock } from 'lucide-react';

const defaultCategories = ['Beverages', 'Starters', 'Main Course', 'Desserts', 'Snacks', 'Specials'];

interface ItemFormState {
  name: string;
  description: string;
  price: string;
  category: string;
  isVeg: boolean;
  isBestseller: boolean;
  inStock: boolean;
  image: string;
}

const emptyForm: ItemFormState = {
  name: '',
  description: '',
  price: '',
  category: 'Beverages',
  isVeg: true,
  isBestseller: false,
  inStock: true,
  image: '',
};

export default function AdminMenuPage() {
  const [items, setItems] = useState<MenuItem[]>([]);
  const [categories, setCategories] = useState<CategoryRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<string>('All');
  const [stockFilter, setStockFilter] = useState<'all' | 'inStock' | 'outOfStock'>('all');
  const [userRole, setUserRole] = useState<string>('admin');
  const [storeId, setStoreId] = useState<string | undefined>(undefined);
  const [togglingId, setTogglingId] = useState<string | null>(null);

  // Add / Edit Modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<MenuItem | null>(null);
  const [form, setForm] = useState<ItemFormState>(emptyForm);
  const [saving, setSaving] = useState(false);

  const canManageMenu = userRole === 'admin';
  const canToggleStock = ['admin', 'kitchen', 'staff'].includes(userRole);

  const fetchAllMenu = useCallback(async () => {
    const [fetchedItems, fetchedCats, profile] = await Promise.all([
      fetchMenuItems(),
      fetchCategories(true),
      getAdminProfile().catch(() => null),
    ]);
    return { fetchedItems, fetchedCats, profile };
  }, []);

  const loadData = useCallback(() => {
    setLoading(true);
    setError(null);
    fetchAllMenu()
      .then(({ fetchedItems, fetchedCats, profile }) => {
        setItems(fetchedItems);
        setCategories(fetchedCats);
        if (profile?.role) setUserRole(profile.role);
        setStoreId(profile?.storeId || profile?.store?.id);
      })
      .catch((err) => {
        setError(err instanceof Error ? err.message : 'Failed to load menu');
      })
      .finally(() => {
        setLoading(false);
      });
  }, [fetchAllMenu]);

  useEffect(() => {
    let active = true;
    fetchAllMenu()
      .then(({ fetchedItems, fetchedCats, profile }) => {
        if (!active) return;
        setItems(fetchedItems);
        setCategories(fetchedCats);
        if (profile?.role) setUserRole(profile.role);
        setStoreId(profile?.storeId || profile?.store?.id);
        setError(null);
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : 'Failed to load menu');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [fetchAllMenu]);

  // Real-time stock sync across Admin / Kitchen / Server tabs
  useEffect(() => {
    const socket = getSocket();
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const onMenuStockUpdated = (rawItem: any) => {
      if (!rawItem?.id) return;
      if (storeId && rawItem.storeId && rawItem.storeId !== storeId) return;
      const normalized = normalizeMenuItem(rawItem);
      setItems((prev) => prev.map((m) => (m.id === normalized.id ? normalized : m)));
    };

    socket.on('menu_stock_updated', onMenuStockUpdated);
    return () => {
      socket.off('menu_stock_updated', onMenuStockUpdated);
    };
  }, [storeId]);

  const categoryNames = Array.from(
    new Set([
      ...categories.map((c) => c.name),
      ...items.map((i) => i.category),
      ...defaultCategories,
    ])
  );

  const filtered = items.filter((item) => {
    const matchesSearch = item.name.toLowerCase().includes(search.toLowerCase());
    const matchesCategory = categoryFilter === 'All' || item.category === categoryFilter;
    const matchesStock =
      stockFilter === 'all' ||
      (stockFilter === 'inStock' && !item.isOutOfStock) ||
      (stockFilter === 'outOfStock' && item.isOutOfStock);
    return matchesSearch && matchesCategory && matchesStock;
  });

  const inStockCount = items.filter((i) => !i.isOutOfStock).length;
  const outOfStockCount = items.length - inStockCount;

  const grouped = categoryNames.reduce<Record<string, MenuItem[]>>((acc, cat) => {
    const catItems = filtered.filter((i) => i.category === cat);
    if (catItems.length > 0) acc[cat] = catItems;
    return acc;
  }, {});

  const handleToggleStock = async (item: MenuItem) => {
    if (!canToggleStock || togglingId === item.id) return;
    setTogglingId(item.id);
    try {
      const updated = await toggleMenuItemStock(item.id, !item.inStock);
      setItems((prev) => prev.map((i) => (i.id === item.id ? updated : i)));
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Failed to toggle stock');
    } finally {
      setTogglingId(null);
    }
  };

  const openAddModal = () => {
    setEditingItem(null);
    setForm({
      ...emptyForm,
      category: categoryNames[0] || 'Beverages',
    });
    setModalOpen(true);
  };

  const openEditModal = (item: MenuItem) => {
    setEditingItem(item);
    setForm({
      name: item.name,
      description: item.description,
      price: String(item.price),
      category: item.category,
      isVeg: item.isVeg,
      isBestseller: Boolean(item.isBestseller),
      inStock: item.inStock,
      image: item.imageUrl || '',
    });
    setModalOpen(true);
  };

  const handleSubmitForm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim() || !form.price) return;
    setSaving(true);
    try {
      if (editingItem) {
        const updated = await updateMenuItem(editingItem.id, {
          name: form.name.trim(),
          description: form.description.trim(),
          price: parseFloat(form.price),
          category: form.category,
          isVeg: form.isVeg,
          isBestseller: form.isBestseller,
          inStock: form.inStock,
          image: form.image.trim(),
        });
        setItems((prev) => prev.map((i) => (i.id === editingItem.id ? updated : i)));
      } else {
        const created = await createMenuItem({
          name: form.name.trim(),
          description: form.description.trim(),
          price: parseFloat(form.price),
          category: form.category,
          isVeg: form.isVeg,
          isBestseller: form.isBestseller,
          inStock: form.inStock,
          image: form.image.trim(),
        });
        setItems((prev) => [created, ...prev]);
      }
      setModalOpen(false);
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Failed to save menu item');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (item: MenuItem) => {
    if (!confirm(`Delete "${item.name}" permanently?`)) return;
    try {
      await deleteMenuItem(item.id);
      setItems((prev) => prev.filter((i) => i.id !== item.id));
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Failed to delete item');
    }
  };

  return (
    <div>
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6">
        <div>
          <h2 className="text-2xl font-bold text-gray-800">
            {canManageMenu ? 'Menu Management' : 'Menu Availability'}
          </h2>
          <p className="text-sm text-gray-500 mt-0.5">
            {items.length} items ({inStockCount} in stock · {outOfStockCount} out of stock)
          </p>
        </div>
        {canManageMenu && (
          <button
            onClick={openAddModal}
            className="inline-flex items-center gap-2 bg-orange-500 hover:bg-orange-600 text-white font-semibold px-4 py-2.5 rounded-lg transition-colors shadow-sm"
          >
            <Plus size={18} />
            Add New Item
          </button>
        )}
      </div>

      {!canManageMenu && (
        <div
          className={`mb-5 rounded-xl border px-4 py-3 text-xs font-medium flex items-center justify-between gap-3 ${
            canToggleStock
              ? 'bg-orange-50 border-orange-200 text-orange-900'
              : 'bg-blue-50 border-blue-200 text-blue-900'
          }`}
        >
          <span>
            {canToggleStock
              ? 'Stock Control Mode: Toggle items between In Stock and Out of Stock. Adding or editing menu prices is restricted to Store Owners.'
              : 'Read-Only Menu View: Check live item availability and prices. Only Store Owners or Kitchen staff can change stock status.'}
          </span>
          <span className="uppercase font-bold px-2 py-0.5 rounded bg-white/80 border border-current/20 flex-shrink-0">
            {userRole}
          </span>
        </div>
      )}

      {error && (
        <div className="bg-red-50 border border-red-200 text-red-700 rounded-xl p-4 mb-6 flex items-center justify-between text-sm">
          <span className="flex items-center gap-2">
            <AlertCircle size={16} /> {error}
          </span>
          <button onClick={loadData} className="text-xs font-bold bg-red-600 text-white px-3 py-1.5 rounded-lg">
            Retry
          </button>
        </div>
      )}

      {/* Filters */}
      <div className="bg-white rounded-xl shadow-sm p-4 mb-6 flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1 min-w-0">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
          <input
            type="text"
            placeholder="Search menu items..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-9 pr-3 py-2 text-base sm:text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-orange-400"
          />
        </div>
        <select
          value={stockFilter}
          onChange={(e) => setStockFilter(e.target.value as 'all' | 'inStock' | 'outOfStock')}
          aria-label="Filter by stock status"
          className="w-full sm:w-auto px-3 py-2 text-base sm:text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-orange-400 bg-white"
        >
          <option value="all">All Stock ({items.length})</option>
          <option value="inStock">In Stock Only ({inStockCount})</option>
          <option value="outOfStock">Out of Stock ({outOfStockCount})</option>
        </select>
        <div className="relative w-full sm:w-auto">
          <Filter size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="w-full sm:w-auto pl-9 pr-8 py-2 text-base sm:text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-orange-400 bg-white appearance-none"
          >
            <option value="All">All Categories</option>
            {categoryNames.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Menu Items by Category */}
      {loading ? (
        <div className="text-center py-16 text-gray-400 flex flex-col items-center">
          <Loader2 size={30} className="animate-spin text-orange-500 mb-2" />
          <p className="text-sm">Loading menu from database...</p>
        </div>
      ) : Object.keys(grouped).length === 0 ? (
        <div className="text-center py-16 text-gray-400 bg-white rounded-xl">
          <p className="text-lg font-medium">No items found</p>
          <p className="text-sm mt-1">Try adjusting your search or add a new item.</p>
        </div>
      ) : (
        <div className="space-y-6">
          {Object.entries(grouped).map(([category, catItems]) => (
            <div key={category} className="bg-white rounded-xl shadow-sm overflow-hidden">
              <div className="px-5 py-3 bg-gray-50 border-b border-gray-100">
                <h3 className="font-semibold text-gray-700">
                  {category}
                  <span className="ml-2 text-xs font-normal text-gray-400">({catItems.length} items)</span>
                </h3>
              </div>

              {/* Mobile Menu Item Cards (< md) */}
              <div className="md:hidden divide-y divide-gray-100">
                {catItems.map((item) => {
                  const isToggling = togglingId === item.id;
                  const inStock = !item.isOutOfStock;
                  return (
                    <div key={item.id} className="p-4 space-y-3">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5 flex-wrap mb-1">
                            <span
                              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-medium
                                ${item.isVeg ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'}`}
                            >
                              <span className={`w-1.5 h-1.5 rounded-full ${item.isVeg ? 'bg-green-500' : 'bg-red-500'}`} />
                              {item.isVeg ? 'Veg' : 'Non-Veg'}
                            </span>
                            {item.isBestseller && (
                              <span className="px-2 py-0.5 bg-amber-100 text-amber-800 text-[11px] font-medium rounded-full">
                                Bestseller
                              </span>
                            )}
                          </div>
                          <p className={`font-semibold text-sm ${inStock ? 'text-gray-900' : 'text-gray-400 line-through'}`}>
                            {item.name}
                          </p>
                          {item.description && (
                            <p className="text-xs text-gray-400 line-clamp-2 mt-0.5">{item.description}</p>
                          )}
                        </div>
                        <span className="font-bold text-sm text-gray-900 flex-shrink-0">
                          {formatCurrency(item.price)}
                        </span>
                      </div>

                      <div className="flex items-center justify-between gap-3 pt-1">
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            role="switch"
                            aria-checked={inStock}
                            aria-label={`Toggle stock for ${item.name}`}
                            disabled={!canToggleStock || isToggling}
                            onClick={() => handleToggleStock(item)}
                            className={`relative inline-flex h-6 w-11 flex-shrink-0 items-center rounded-full transition-colors focus:outline-none focus:ring-2 focus:ring-orange-400 focus:ring-offset-1 ${
                              inStock ? 'bg-green-500' : 'bg-red-400'
                            } ${!canToggleStock ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'}`}
                          >
                            <span
                              className={`inline-flex h-5 w-5 transform items-center justify-center rounded-full bg-white shadow-sm transition-transform ${
                                inStock ? 'translate-x-5' : 'translate-x-0.5'
                              }`}
                            >
                              {isToggling && <Loader2 size={11} className="animate-spin text-gray-500" />}
                            </span>
                          </button>
                          <span className={`text-xs font-semibold ${inStock ? 'text-green-700' : 'text-red-600'}`}>
                            {inStock ? 'In Stock' : 'Out of Stock'}
                          </span>
                          {!canToggleStock && <Lock size={12} className="text-gray-400" />}
                        </div>

                        {canManageMenu && (
                          <div className="flex items-center gap-3">
                            <button
                              onClick={() => openEditModal(item)}
                              className="inline-flex items-center gap-1 text-xs text-blue-600 hover:text-blue-800 font-medium py-1"
                            >
                              <Pencil size={13} /> Edit
                            </button>
                            <button
                              onClick={() => handleDelete(item)}
                              className="inline-flex items-center gap-1 text-xs text-red-500 hover:text-red-700 font-medium py-1"
                            >
                              <Trash2 size={13} /> Delete
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Tablet & Desktop Table (>= md) */}
              <div className="hidden md:block overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="text-left text-gray-400 text-xs border-b border-gray-100">
                      <th className="px-5 py-2 font-medium">Name</th>
                      <th className="px-5 py-2 font-medium">Type</th>
                      <th className="px-5 py-2 font-medium">Price</th>
                      <th className="px-5 py-2 font-medium">Badge</th>
                      <th className="px-5 py-2 font-medium">Stock Toggle</th>
                      {canManageMenu && <th className="px-5 py-2 font-medium">Actions</th>}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-50">
                    {catItems.map((item) => {
                      const isToggling = togglingId === item.id;
                      const inStock = !item.isOutOfStock;
                      return (
                      <tr key={item.id} className="hover:bg-gray-50 transition-colors">
                        <td className="px-5 py-3">
                          <p className={`font-medium ${inStock ? 'text-gray-800' : 'text-gray-400 line-through'}`}>
                            {item.name}
                          </p>
                          <p className="text-xs text-gray-400 truncate max-w-[240px]">{item.description}</p>
                        </td>

                        <td className="px-5 py-3">
                          <span
                            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs font-medium
                              ${item.isVeg ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'}`}
                          >
                            <span
                              className={`w-2 h-2 rounded-full ${item.isVeg ? 'bg-green-500' : 'bg-red-500'}`}
                            />
                            {item.isVeg ? 'Veg' : 'Non-Veg'}
                          </span>
                        </td>

                        <td className="px-5 py-3 font-semibold text-gray-800">
                          {formatCurrency(item.price)}
                        </td>

                        <td className="px-5 py-3">
                          {item.isBestseller ? (
                            <span className="px-2 py-0.5 bg-amber-100 text-amber-800 text-xs font-medium rounded-full">
                              Bestseller
                            </span>
                          ) : (
                            <span className="text-xs text-gray-300">—</span>
                          )}
                        </td>

                        <td className="px-5 py-3">
                          <div className="flex items-center gap-2.5">
                            <button
                              type="button"
                              role="switch"
                              aria-checked={inStock}
                              aria-label={`Toggle stock for ${item.name}`}
                              disabled={!canToggleStock || isToggling}
                              onClick={() => handleToggleStock(item)}
                              title={
                                canToggleStock
                                  ? `Click to mark ${inStock ? 'Out of Stock' : 'In Stock'}`
                                  : 'Only Store Owner, Kitchen, or Staff can change stock'
                              }
                              className={`relative inline-flex h-6 w-11 flex-shrink-0 items-center rounded-full transition-colors focus:outline-none focus:ring-2 focus:ring-orange-400 focus:ring-offset-1 ${
                                inStock ? 'bg-green-500' : 'bg-red-400'
                              } ${
                                !canToggleStock
                                  ? 'opacity-50 cursor-not-allowed'
                                  : 'cursor-pointer hover:brightness-95'
                              }`}
                            >
                              <span
                                className={`inline-flex h-5 w-5 transform items-center justify-center rounded-full bg-white shadow-sm transition-transform ${
                                  inStock ? 'translate-x-5' : 'translate-x-0.5'
                                }`}
                              >
                                {isToggling && <Loader2 size={11} className="animate-spin text-gray-500" />}
                              </span>
                            </button>
                            <span
                              className={`text-xs font-semibold whitespace-nowrap ${
                                inStock ? 'text-green-700' : 'text-red-600'
                              }`}
                            >
                              {inStock ? 'In Stock' : 'Out of Stock'}
                            </span>
                            {!canToggleStock && <Lock size={12} className="text-gray-400" />}
                          </div>
                        </td>

                        {canManageMenu && (
                          <td className="px-5 py-3">
                            <div className="flex items-center gap-3">
                              <button
                                onClick={() => openEditModal(item)}
                                className="inline-flex items-center gap-1 text-xs text-blue-600 hover:text-blue-800 font-medium"
                              >
                                <Pencil size={13} />
                                Edit
                              </button>
                              <button
                                onClick={() => handleDelete(item)}
                                className="inline-flex items-center gap-1 text-xs text-red-500 hover:text-red-700 font-medium"
                              >
                                <Trash2 size={13} />
                                Delete
                              </button>
                            </div>
                          </td>
                        )}
                      </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Add / Edit Item Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/50" onClick={() => setModalOpen(false)} />
          <div className="relative bg-white rounded-2xl shadow-2xl w-full max-w-md max-h-[90dvh] overflow-y-auto p-5 sm:p-6">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-bold text-gray-800">
                {editingItem ? 'Edit Menu Item' : 'Add New Menu Item'}
              </h3>
              <button onClick={() => setModalOpen(false)} className="text-gray-400 hover:text-gray-600">
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleSubmitForm} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-gray-600 mb-1">Item Name *</label>
                <input
                  type="text"
                  required
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  placeholder="e.g. Masala Chai"
                  className="w-full px-3 py-2 text-base sm:text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-orange-400"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-gray-600 mb-1">Price (₹) *</label>
                  <input
                    type="number"
                    required
                    min="1"
                    step="0.01"
                    value={form.price}
                    onChange={(e) => setForm({ ...form, price: e.target.value })}
                    placeholder="120"
                    className="w-full px-3 py-2 text-base sm:text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-orange-400"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-600 mb-1">Category *</label>
                  <select
                    value={form.category}
                    onChange={(e) => setForm({ ...form, category: e.target.value })}
                    className="w-full px-3 py-2 text-base sm:text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-orange-400 bg-white"
                  >
                    {categoryNames.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-600 mb-1">Description</label>
                <textarea
                  rows={2}
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                  placeholder="Brief description of ingredients or flavor..."
                  className="w-full px-3 py-2 text-base sm:text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-orange-400"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-600 mb-1">Image URL (Optional)</label>
                <input
                  type="url"
                  value={form.image}
                  onChange={(e) => setForm({ ...form, image: e.target.value })}
                  placeholder="https://images.unsplash.com/..."
                  className="w-full px-3 py-2 text-base sm:text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-orange-400"
                />
              </div>

              <div className="flex flex-wrap gap-4 pt-1">
                <label className="inline-flex items-center gap-2 text-xs font-medium text-gray-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.isVeg}
                    onChange={(e) => setForm({ ...form, isVeg: e.target.checked })}
                    className="rounded text-orange-500"
                  />
                  Vegetarian
                </label>
                <label className="inline-flex items-center gap-2 text-xs font-medium text-gray-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.isBestseller}
                    onChange={(e) => setForm({ ...form, isBestseller: e.target.checked })}
                    className="rounded text-orange-500"
                  />
                  Bestseller
                </label>
                <label className="inline-flex items-center gap-2 text-xs font-medium text-gray-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.inStock}
                    onChange={(e) => setForm({ ...form, inStock: e.target.checked })}
                    className="rounded text-orange-500"
                  />
                  In Stock
                </label>
              </div>

              <div className="flex gap-2 pt-3 border-t border-gray-100">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="flex-1 py-2.5 text-xs font-semibold text-gray-600 bg-gray-100 hover:bg-gray-200 rounded-lg"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="flex-1 py-2.5 text-xs font-semibold text-white bg-orange-500 hover:bg-orange-600 disabled:opacity-60 rounded-lg flex items-center justify-center gap-1.5"
                >
                  {saving && <Loader2 size={14} className="animate-spin" />}
                  {editingItem ? 'Save Changes' : 'Create Item'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
