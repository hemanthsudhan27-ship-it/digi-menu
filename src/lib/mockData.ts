// =============================================
// Cafe QR Menu - Mock Data (Phase 1 / Frontend Dev)
// Replace with real API calls once backend is ready
// =============================================

import { MenuItem, Order, Table } from '@/types';

export const mockMenuItems: MenuItem[] = [
  {
    id: 'item-001',
    name: 'Masala Chai',
    description: 'Traditional Indian spiced tea brewed with ginger, cardamom & cinnamon.',
    price: 60,
    category: 'Beverages',
    isVeg: true,
    isOutOfStock: false,
    tags: ['hot', 'popular'],
  },
  {
    id: 'item-002',
    name: 'Cold Coffee',
    description: 'Rich blended coffee with milk and ice, topped with whipped cream.',
    price: 120,
    category: 'Beverages',
    isVeg: true,
    isOutOfStock: false,
    tags: ['cold', 'popular'],
  },
  {
    id: 'item-003',
    name: 'Paneer Tikka',
    description: 'Marinated cottage cheese cubes grilled in a tandoor with spices.',
    price: 220,
    category: 'Starters',
    isVeg: true,
    isOutOfStock: false,
    tags: ['grilled', 'spicy'],
  },
  {
    id: 'item-004',
    name: 'Chicken Wings',
    description: 'Crispy fried chicken wings tossed in smoky BBQ sauce.',
    price: 280,
    category: 'Starters',
    isVeg: false,
    isOutOfStock: false,
    tags: ['fried', 'bbq'],
  },
  {
    id: 'item-005',
    name: 'Veg Burger',
    description: 'Crispy veggie patty with fresh lettuce, tomato, and house sauce in a brioche bun.',
    price: 160,
    category: 'Snacks',
    isVeg: true,
    isOutOfStock: false,
    tags: ['filling', 'popular'],
  },
  {
    id: 'item-006',
    name: 'Pasta Arrabbiata',
    description: 'Penne pasta in a spicy tomato sauce with garlic and fresh basil.',
    price: 240,
    category: 'Main Course',
    isVeg: true,
    isOutOfStock: true,
    tags: ['spicy', 'italian'],
  },
  {
    id: 'item-007',
    name: 'Chocolate Lava Cake',
    description: 'Warm chocolate cake with a molten center, served with vanilla ice cream.',
    price: 180,
    category: 'Desserts',
    isVeg: true,
    isOutOfStock: false,
    tags: ['sweet', 'hot', 'popular'],
  },
  {
    id: 'item-008',
    name: 'Club Sandwich',
    description: 'Triple-decker sandwich with chicken, egg, cheese, and fresh veggies.',
    price: 200,
    category: 'Snacks',
    isVeg: false,
    isOutOfStock: false,
    tags: ['filling'],
  },
  {
    id: 'item-009',
    name: 'Mango Lassi',
    description: 'Thick and creamy yogurt-based drink blended with fresh Alphonso mangoes.',
    price: 100,
    category: 'Beverages',
    isVeg: true,
    isOutOfStock: false,
    tags: ['cold', 'seasonal'],
  },
  {
    id: 'item-010',
    name: 'Chef\'s Special Thali',
    description: 'A complete meal with dal, sabzi, rice, roti, salad, and dessert.',
    price: 350,
    category: 'Specials',
    isVeg: true,
    isOutOfStock: false,
    tags: ['value', 'popular', 'filling'],
  },
];

export const mockTables: Table[] = [
  { id: 'table-1', number: 1, capacity: 2, isOccupied: false },
  { id: 'table-2', number: 2, capacity: 4, isOccupied: true, currentOrderId: 'order-001' },
  { id: 'table-3', number: 3, capacity: 4, isOccupied: true, currentOrderId: 'order-002' },
  { id: 'table-4', number: 4, capacity: 6, isOccupied: false },
  { id: 'table-5', number: 5, capacity: 2, isOccupied: false },
  { id: 'table-6', number: 6, capacity: 8, isOccupied: true, currentOrderId: 'order-003' },
];

export const mockOrders: Order[] = [
  {
    id: 'order-001',
    tableId: 'table-2',
    items: [
      { menuItemId: 'item-001', name: 'Masala Chai', price: 60, quantity: 2 },
      { menuItemId: 'item-003', name: 'Paneer Tikka', price: 220, quantity: 1 },
    ],
    status: 'New',
    totalAmount: 340,
    createdAt: new Date('2026-11-15T16:00:00+05:30'),
    updatedAt: new Date('2026-11-15T16:00:00+05:30'),
  },
  {
    id: 'order-002',
    tableId: 'table-3',
    items: [
      { menuItemId: 'item-004', name: 'Chicken Wings', price: 280, quantity: 1 },
      { menuItemId: 'item-002', name: 'Cold Coffee', price: 120, quantity: 2 },
    ],
    status: 'Preparing',
    totalAmount: 520,
    createdAt: new Date('2026-11-15T15:50:00+05:30'),
    updatedAt: new Date('2026-11-15T15:55:00+05:30'),
  },
  {
    id: 'order-003',
    tableId: 'table-6',
    items: [
      { menuItemId: 'item-010', name: "Chef's Special Thali", price: 350, quantity: 3 },
      { menuItemId: 'item-009', name: 'Mango Lassi', price: 100, quantity: 3 },
    ],
    status: 'Served',
    totalAmount: 1350,
    createdAt: new Date('2026-11-15T15:30:00+05:30'),
    updatedAt: new Date('2026-11-15T16:10:00+05:30'),
  },
];
