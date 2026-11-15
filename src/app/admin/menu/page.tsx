'use client';

import { useState } from 'react';
import { mockMenuItems } from '@/lib/mockData';
import { MenuItem, Category } from '@/types';
import { formatCurrency } from '@/lib/utils';
import { Plus, Pencil, Search, Filter } from 'lucide-react';

const categories: Category[] = ['Beverages', 'Starters', 'Main Course', 'Desserts', 'Snacks', 'Specials'];

export default function AdminMenuPage() {
  const [items, setItems] = useState<MenuItem[]>(mockMenuItems);
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<Category | 'All'>('All');

  const filtered = items.filter((item) => {
    const matchesSearch = item.name.toLowerCase().includes(search.toLowerCase());
    const matchesCategory = categoryFilter === 'All' || item.category === categoryFilter;
    return matchesSearch && matchesCategory;
  });

  // Group by category
  const grouped = categories.reduce<Record<string, MenuItem[]>>((acc, cat) => {
    const catItems = filtered.filter((i) => i.category === cat);
    if (catItems.length > 0) acc[cat] = catItems;
    return acc;
  }, {});

  const toggleOutOfStock = (id: string) => {
    setItems((prev) =>
      prev.map((item) =>
        item.id === id ? { ...item, isOutOfStock: !item.isOutOfStock } : item
      )
    );
  };

  return (
    <div>
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6">
        <div>
          <h2 className="text-2xl font-bold text-gray-800">Menu Management</h2>
          <p className="text-sm text-gray-500 mt-0.5">{items.length} items across {categories.length} categories</p>
        </div>
        <button
          className="inline-flex items-center gap-2 bg-orange-500 hover:bg-orange-600 text-white font-semibold px-4 py-2.5 rounded-lg transition-colors shadow-sm"
          onClick={() => alert('Add New Item form coming in Phase 2!')}
        >
          <Plus size={18} />
          Add New Item
        </button>
      </div>

      {/* Filters */}
      <div className="bg-white rounded-xl shadow-sm p-4 mb-6 flex flex-col sm:flex-row gap-3">
        {/* Search */}
        <div className="relative flex-1">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
          <input
            type="text"
            placeholder="Search menu items..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-9 pr-3 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-orange-400"
          />
        </div>
        {/* Category Filter */}
        <div className="relative">
          <Filter size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value as Category | 'All')}
            className="pl-9 pr-8 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-orange-400 bg-white appearance-none"
          >
            <option value="All">All Categories</option>
            {categories.map((cat) => (
              <option key={cat} value={cat}>{cat}</option>
            ))}
          </select>
        </div>
      </div>

      {/* Menu Items by Category */}
      {Object.keys(grouped).length === 0 ? (
        <div className="text-center py-16 text-gray-400">
          <p className="text-lg font-medium">No items found</p>
          <p className="text-sm mt-1">Try adjusting your search or filter.</p>
        </div>
      ) : (
        <div className="space-y-6">
          {Object.entries(grouped).map(([category, catItems]) => (
            <div key={category} className="bg-white rounded-xl shadow-sm overflow-hidden">
              {/* Category Header */}
              <div className="px-5 py-3 bg-gray-50 border-b border-gray-100">
                <h3 className="font-semibold text-gray-700">
                  {category}
                  <span className="ml-2 text-xs font-normal text-gray-400">({catItems.length} items)</span>
                </h3>
              </div>

              {/* Items Table */}
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left text-gray-400 text-xs border-b border-gray-100">
                    <th className="px-5 py-2 font-medium">Name</th>
                    <th className="px-5 py-2 font-medium">Type</th>
                    <th className="px-5 py-2 font-medium">Price</th>
                    <th className="px-5 py-2 font-medium">Tags</th>
                    <th className="px-5 py-2 font-medium">Status</th>
                    <th className="px-5 py-2 font-medium">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-50">
                  {catItems.map((item) => (
                    <tr key={item.id} className="hover:bg-gray-50 transition-colors">
                      {/* Name */}
                      <td className="px-5 py-3">
                        <p className="font-medium text-gray-800">{item.name}</p>
                        <p className="text-xs text-gray-400 truncate max-w-[200px]">{item.description}</p>
                      </td>

                      {/* Veg / Non-Veg */}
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

                      {/* Price */}
                      <td className="px-5 py-3 font-semibold text-gray-800">
                        {formatCurrency(item.price)}
                      </td>

                      {/* Tags */}
                      <td className="px-5 py-3">
                        <div className="flex flex-wrap gap-1">
                          {item.tags?.map((tag) => (
                            <span key={tag} className="px-1.5 py-0.5 bg-gray-100 text-gray-500 text-xs rounded">
                              {tag}
                            </span>
                          ))}
                        </div>
                      </td>

                      {/* Out of Stock Toggle */}
                      <td className="px-5 py-3">
                        <button
                          onClick={() => toggleOutOfStock(item.id)}
                          className={`px-2.5 py-1 rounded-full text-xs font-semibold transition-colors
                            ${item.isOutOfStock
                              ? 'bg-red-100 text-red-700 hover:bg-red-200'
                              : 'bg-green-100 text-green-700 hover:bg-green-200'
                            }`}
                        >
                          {item.isOutOfStock ? 'Out of Stock' : 'Available'}
                        </button>
                      </td>

                      {/* Edit Action */}
                      <td className="px-5 py-3">
                        <button
                          onClick={() => alert(`Edit "${item.name}" — form coming soon!`)}
                          className="inline-flex items-center gap-1 text-xs text-blue-600 hover:text-blue-800 font-medium"
                        >
                          <Pencil size={13} />
                          Edit
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
