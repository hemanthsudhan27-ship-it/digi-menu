// =============================================
// Cafe QR Menu & Management System - Types
// Aligned with backend Prisma PostgreSQL schema
// =============================================

export type Category =
  | 'Beverages'
  | 'Starters'
  | 'Main Course'
  | 'Desserts'
  | 'Snacks'
  | 'Specials'
  | (string & {});

export interface CategoryRecord {
  id: string;
  name: string;
  description?: string | null;
  image?: string | null;
  order: number;
  isActive: boolean;
}

export type BackendOrderStatus =
  | 'received'
  | 'preparing'
  | 'ready'
  | 'served'
  | 'completed'
  | 'cancelled';

export type PaymentStatus = 'pending' | 'paid';
export type PaymentMethod = 'unpaid' | 'cash' | 'upi' | 'card';

export interface MenuItem {
  id: string;
  name: string;
  description: string;
  price: number;
  category: Category;
  categoryId?: string;
  isVeg: boolean;
  isBestseller?: boolean;
  inStock: boolean;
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
  id?: string;
  menuItemId: string;
  name: string;
  price: number;
  quantity: number;
  notes?: string | null;
}

export interface Order {
  id: string;
  orderNumber: string;
  tableId: string;
  tableNo: number;
  items: OrderItem[];
  status: BackendOrderStatus;
  paymentStatus: PaymentStatus;
  paymentMethod: PaymentMethod;
  totalAmount: number;
  createdAt: Date;
  updatedAt: Date;
}

export interface Table {
  id: string;
  number: number;
  tableNo: number;
  capacity: number;
  status: 'available' | 'occupied' | 'reserved' | string;
  isOccupied: boolean;
  qrCodeUrl?: string | null;
  orderCount?: number;
  currentOrderId?: string;
}

export interface Bill {
  orderId: string;
  orderNumber?: string;
  tableId: string;
  tableNumber: number;
  items: OrderItem[];
  subtotal: number;
  tax: number;
  total: number;
  paymentStatus?: PaymentStatus;
  paymentMethod?: PaymentMethod;
  orderStatus?: BackendOrderStatus;
  generatedAt: Date;
}

export interface BillingSummary {
  date: string;
  totalOrders: number;
  completedOrders: number;
  paidOrdersCount: number;
  totalRevenue: number;
  paymentBreakdown: {
    cash: number;
    upi: number;
    card: number;
  };
}

export interface WaiterCallAlert {
  tableId: string;
  reason: string;
  timestamp: string;
}

export interface StoreInfo {
  id: string;
  name: string;
  slug: string;
  address?: string | null;
  phone?: string | null;
  plan?: string;
  isActive: boolean;
  isDefault?: boolean;
}

export interface PublicStoreWithTables extends StoreInfo {
  tables: {
    id: string;
    tableNo: number;
    capacity: number;
    status: string;
  }[];
}

export type StaffRole = 'kitchen' | 'server' | 'staff';

export interface StoreStaff {
  id: string;
  name: string;
  email: string;
  role: StaffRole;
  storeId?: string | null;
  createdAt?: string;
  updatedAt?: string;
}

export interface AdminUser {
  id: string;
  name: string;
  email: string;
  role: string;
  storeId?: string | null;
  store?: StoreInfo | null;
}
