// =============================================
// Cafe QR Menu & Management System - Types
// =============================================

export type Category =
  | 'Beverages'
  | 'Starters'
  | 'Main Course'
  | 'Desserts'
  | 'Snacks'
  | 'Specials';

export type OrderStatus = 'New' | 'Preparing' | 'Served';

export interface MenuItem {
  id: string;
  name: string;
  description: string;
  price: number;
  category: Category;
  isVeg: boolean;
  isOutOfStock: boolean;
  imageUrl?: string;
  tags?: string[];
}

export interface CartItem {
  menuItem: MenuItem;
  quantity: number;
  notes?: string;
}

export interface OrderItem {
  menuItemId: string;
  name: string;
  price: number;
  quantity: number;
  notes?: string;
}

export interface Order {
  id: string;
  tableId: string;
  items: OrderItem[];
  status: OrderStatus;
  totalAmount: number;
  createdAt: Date;
  updatedAt: Date;
}

export interface Table {
  id: string;
  number: number;
  capacity: number;
  isOccupied: boolean;
  currentOrderId?: string;
}

export interface Bill {
  orderId: string;
  tableId: string;
  tableNumber: number;
  items: OrderItem[];
  subtotal: number;
  tax: number;
  total: number;
  generatedAt: Date;
}
