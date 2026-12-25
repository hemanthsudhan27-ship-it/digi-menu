// =============================================
// Cafe QR Menu - Legacy Mock Data Reference
// Live application now fetches directly from backend API
// =============================================

import { MenuItem, Order, Table } from '@/types';

export const mockMenuItems: MenuItem[] = [
  {
    id: 'item-001',
    name: 'Masala Chai',
    description: 'Traditional Indian spiced tea brewed with fresh ginger, crushed cardamom & aromatic cinnamon.',
    price: 60,
    category: 'Beverages',
    isVeg: true,
    isBestseller: true,
    inStock: true,
    isOutOfStock: false,
    imageUrl: 'https://images.unsplash.com/photo-1576092768241-dec231879fc3?auto=format&fit=crop&w=400&q=80',
    tags: ['hot', 'bestseller'],
  },
];

export const mockTables: Table[] = [
  { id: 'table-1', number: 1, tableNo: 1, capacity: 2, status: 'available', isOccupied: false },
];

export const mockOrders: Order[] = [
  {
    id: 'order-001',
    orderNumber: '#ORD-1001',
    tableId: 'table-1',
    tableNo: 1,
    items: [{ menuItemId: 'item-001', name: 'Masala Chai', price: 60, quantity: 2 }],
    status: 'received',
    paymentStatus: 'pending',
    paymentMethod: 'unpaid',
    totalAmount: 120,
    createdAt: new Date('2026-11-15T16:00:00+05:30'),
    updatedAt: new Date('2026-11-15T16:00:00+05:30'),
  },
];
