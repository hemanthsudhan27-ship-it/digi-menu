// =============================================
// Centralized Backend API Client (Multi-Store)
// =============================================

import type {
  AdminUser,
  BackendOrderStatus,
  BillingSummary,
  CategoryRecord,
  FinancialPeriod,
  FinancialReport,
  MenuItem,
  Order,
  PublicStoreWithTables,
  StaffRole,
  StoreInfo,
  StoreStaff,
  StoreNotification,
  Table,
} from '@/types';
import { reconnectSocketWithAuth } from '@/lib/socket';

const DEFAULT_API_URL = 'http://localhost:5000/api';
const TOKEN_KEY = 'digimenu_admin_token';

/**
 * Resolves the API base URL.
 * When accessed from a mobile phone on a local network (e.g. 192.168.x.x:3000),
 * swaps localhost in the default URL with the current browser hostname so QR scans work seamlessly.
 */
export function getApiBaseUrl(): string {
  const configured = process.env.NEXT_PUBLIC_API_URL || DEFAULT_API_URL;
  if (typeof window !== 'undefined') {
    const host = window.location.hostname;
    if (host && host !== 'localhost' && host !== '127.0.0.1' && configured.includes('localhost')) {
      return configured.replace('localhost', host);
    }
  }
  return configured;
}

export function getAuthToken(): string | null {
  if (typeof window === 'undefined') return null;
  // Use sessionStorage so each browser tab keeps its own independent login (Owner / Kitchen / Server)
  return sessionStorage.getItem(TOKEN_KEY);
}

export function setAuthToken(token: string | null): void {
  if (typeof window === 'undefined') return;
  // Clean up any legacy shared localStorage token from earlier versions
  localStorage.removeItem(TOKEN_KEY);
  if (token) {
    sessionStorage.setItem(TOKEN_KEY, token);
  } else {
    sessionStorage.removeItem(TOKEN_KEY);
  }
  reconnectSocketWithAuth();
}

export function logoutAdmin(): void {
  setAuthToken(null);
}

interface ApiEnvelope<T> {
  success: boolean;
  data: T;
  count?: number;
  message?: string;
}

async function apiRequest<T>(path: string, options: RequestInit = {}): Promise<T> {
  const url = `${getApiBaseUrl()}${path}`;
  const token = getAuthToken();

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options.headers as Record<string, string> | undefined),
  };

  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const res = await fetch(url, {
    ...options,
    headers,
    cache: 'no-store',
  });

  const payload = await res.json().catch(() => ({}));

  if (!res.ok || payload.success === false) {
    throw new Error(payload.message || `API request failed (${res.status})`);
  }

  return payload.data as T;
}

// =============================================
// Normalizers (Backend Prisma -> Frontend Types)
// =============================================

interface RawMenuItem {
  id: string;
  name: string;
  description?: string | null;
  price: number;
  categoryId?: string;
  category?: { id?: string; name?: string } | string | null;
  isVeg?: boolean;
  isBestseller?: boolean;
  inStock?: boolean;
  image?: string | null;
}

export function normalizeMenuItem(raw: RawMenuItem): MenuItem {
  const categoryName =
    typeof raw.category === 'string'
      ? raw.category
      : raw.category?.name || 'Specials';
  const categoryId =
    raw.categoryId ||
    (typeof raw.category === 'object' && raw.category ? raw.category.id : undefined);

  const inStock = raw.inStock !== undefined ? Boolean(raw.inStock) : true;
  const isBestseller = Boolean(raw.isBestseller);

  return {
    id: raw.id,
    name: raw.name,
    description: raw.description || '',
    price: Number(raw.price),
    category: categoryName,
    categoryId,
    isVeg: raw.isVeg !== undefined ? Boolean(raw.isVeg) : true,
    isBestseller,
    inStock,
    isOutOfStock: !inStock,
    imageUrl: raw.image || undefined,
    tags: isBestseller ? ['bestseller'] : [],
  };
}

interface RawTable {
  id: string;
  tableNo: number;
  capacity?: number;
  status?: string;
  qrCodeUrl?: string | null;
  orderCount?: number;
  _count?: { orders?: number };
}

export function normalizeTable(raw: RawTable): Table {
  const status = raw.status || 'available';
  return {
    id: raw.id,
    number: Number(raw.tableNo),
    tableNo: Number(raw.tableNo),
    capacity: Number(raw.capacity || 4),
    status,
    isOccupied: status !== 'available',
    qrCodeUrl: raw.qrCodeUrl,
    orderCount: raw.orderCount ?? raw._count?.orders,
  };
}

interface RawOrderItem {
  id?: string;
  menuItemId?: string | null;
  name: string;
  price: number;
  quantity: number;
  notes?: string | null;
}

interface RawOrder {
  id: string;
  orderNumber: string;
  tableId: string;
  table?: { id: string; tableNo: number } | null;
  totalAmount: number;
  status: BackendOrderStatus;
  paymentStatus: 'pending' | 'paid';
  paymentMethod: 'unpaid' | 'cash' | 'upi' | 'card';
  items?: RawOrderItem[];
  createdAt: string | Date;
  updatedAt: string | Date;
}

export function normalizeOrder(raw: RawOrder): Order {
  return {
    id: raw.id,
    orderNumber: raw.orderNumber,
    tableId: raw.tableId,
    tableNo: raw.table?.tableNo ?? 0,
    totalAmount: Number(raw.totalAmount),
    status: raw.status,
    paymentStatus: raw.paymentStatus,
    paymentMethod: raw.paymentMethod,
    items: (raw.items || []).map((item) => ({
      id: item.id,
      menuItemId: item.menuItemId || item.id || '',
      name: item.name,
      price: Number(item.price),
      quantity: Number(item.quantity),
      notes: item.notes,
    })),
    createdAt: new Date(raw.createdAt),
    updatedAt: new Date(raw.updatedAt),
  };
}

/**
 * Inserts a new order at the top or updates an existing order in-memory
 * without firing redundant HTTP refetches on WebSocket push events.
 */
export function upsertOrder(prev: Order[], incoming: Order): Order[] {
  const exists = prev.some((o) => o.id === incoming.id);
  return exists ? prev.map((o) => (o.id === incoming.id ? incoming : o)) : [incoming, ...prev];
}

// =============================================
// Public Stores API
// =============================================

export async function fetchPublicStores(): Promise<PublicStoreWithTables[]> {
  return apiRequest<PublicStoreWithTables[]>('/stores');
}

export async function fetchStoreBySlug(slugOrId: string): Promise<StoreInfo> {
  return apiRequest<StoreInfo>(`/stores/${encodeURIComponent(slugOrId)}`);
}

// =============================================
// Auth API
// =============================================

export async function loginAdmin(email: string, password: string): Promise<AdminUser & { token: string }> {
  const data = await apiRequest<AdminUser & { token: string }>('/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email, password }),
  });
  setAuthToken(data.token);
  return data;
}

export async function getAdminProfile(): Promise<AdminUser> {
  return apiRequest<AdminUser>('/auth/me');
}

// =============================================
// Categories API
// =============================================

export async function fetchCategories(includeInactive = false, storeSlug?: string): Promise<CategoryRecord[]> {
  const query = new URLSearchParams();
  if (includeInactive) query.set('includeInactive', 'true');
  if (storeSlug) query.set('store', storeSlug);
  const qs = query.toString() ? `?${query.toString()}` : '';
  return apiRequest<CategoryRecord[]>(`/categories${qs}`);
}

export async function createCategory(data: {
  name: string;
  description?: string;
  order?: number;
}): Promise<CategoryRecord> {
  return apiRequest<CategoryRecord>('/categories', {
    method: 'POST',
    body: JSON.stringify(data),
  });
}

// =============================================
// Menu API
// =============================================

export async function fetchMenuItems(params?: {
  category?: string;
  isVeg?: boolean;
  inStock?: boolean;
  isBestseller?: boolean;
  store?: string;
}): Promise<MenuItem[]> {
  const query = new URLSearchParams();
  if (params?.category) query.set('category', params.category);
  if (params?.isVeg !== undefined) query.set('isVeg', String(params.isVeg));
  if (params?.inStock !== undefined) query.set('inStock', String(params.inStock));
  if (params?.isBestseller !== undefined) query.set('isBestseller', String(params.isBestseller));
  if (params?.store) query.set('store', params.store);
  const qs = query.toString() ? `?${query.toString()}` : '';

  const rawList = await apiRequest<RawMenuItem[]>(`/menu${qs}`);
  return rawList.map(normalizeMenuItem);
}

export async function createMenuItem(data: {
  name: string;
  description: string;
  price: number;
  category: string;
  isVeg: boolean;
  isBestseller?: boolean;
  inStock?: boolean;
  image?: string;
}): Promise<MenuItem> {
  const raw = await apiRequest<RawMenuItem>('/menu', {
    method: 'POST',
    body: JSON.stringify(data),
  });
  return normalizeMenuItem(raw);
}

export async function updateMenuItem(
  id: string,
  data: Partial<{
    name: string;
    description: string;
    price: number;
    category: string;
    isVeg: boolean;
    isBestseller: boolean;
    inStock: boolean;
    image: string;
  }>
): Promise<MenuItem> {
  const raw = await apiRequest<RawMenuItem>(`/menu/${id}`, {
    method: 'PUT',
    body: JSON.stringify(data),
  });
  return normalizeMenuItem(raw);
}

export async function toggleMenuItemStock(id: string, inStock?: boolean): Promise<MenuItem> {
  const raw = await apiRequest<RawMenuItem>(`/menu/${id}/stock`, {
    method: 'PATCH',
    body: JSON.stringify(inStock !== undefined ? { inStock } : {}),
  });
  return normalizeMenuItem(raw);
}

export async function deleteMenuItem(id: string): Promise<void> {
  await apiRequest<ApiEnvelope<unknown>>(`/menu/${id}`, {
    method: 'DELETE',
  });
}

// =============================================
// Tables API
// =============================================

export async function fetchTables(storeSlug?: string): Promise<Table[]> {
  const qs = storeSlug ? `?store=${encodeURIComponent(storeSlug)}` : '';
  const rawList = await apiRequest<RawTable[]>(`/tables${qs}`);
  return rawList.map(normalizeTable);
}

export async function createTable(data: {
  tableNo?: number;
  capacity: number;
  status?: 'available' | 'occupied' | 'reserved';
}): Promise<Table> {
  const raw = await apiRequest<RawTable>('/tables', {
    method: 'POST',
    body: JSON.stringify(data),
  });
  return normalizeTable(raw);
}

export async function updateTable(
  id: string,
  data: {
    tableNo?: number;
    capacity?: number;
    status?: 'available' | 'occupied' | 'reserved';
  }
): Promise<Table> {
  const raw = await apiRequest<RawTable>(`/tables/${id}`, {
    method: 'PUT',
    body: JSON.stringify(data),
  });
  return normalizeTable(raw);
}

export async function deleteTable(id: string): Promise<void> {
  await apiRequest<unknown>(`/tables/${id}`, {
    method: 'DELETE',
  });
}

// =============================================
// Orders API
// =============================================

export async function fetchOrders(params?: {
  status?: string;
  tableId?: string;
  date?: string;
}): Promise<Order[]> {
  const query = new URLSearchParams();
  if (params?.status) query.set('status', params.status);
  if (params?.tableId) query.set('tableId', params.tableId);
  if (params?.date) query.set('date', params.date);
  const qs = query.toString() ? `?${query.toString()}` : '';

  const rawList = await apiRequest<RawOrder[]>(`/orders${qs}`);
  return rawList.map(normalizeOrder);
}

export async function fetchTableOrders(tableId: string, storeSlug?: string): Promise<Order[]> {
  const qs = storeSlug ? `?store=${encodeURIComponent(storeSlug)}` : '';
  const rawList = await apiRequest<RawOrder[]>(`/orders/table/${encodeURIComponent(tableId)}${qs}`);
  return rawList.map(normalizeOrder);
}

export async function createOrder(data: {
  tableId: string;
  storeSlug?: string;
  items: {
    menuItemId: string;
    name: string;
    price: number;
    quantity: number;
    notes?: string;
  }[];
}): Promise<Order> {
  const raw = await apiRequest<RawOrder>('/orders', {
    method: 'POST',
    body: JSON.stringify(data),
  });
  return normalizeOrder(raw);
}

export async function updateOrderStatus(id: string, status: BackendOrderStatus): Promise<Order> {
  const raw = await apiRequest<RawOrder>(`/orders/${id}/status`, {
    method: 'PATCH',
    body: JSON.stringify({ status }),
  });
  return normalizeOrder(raw);
}

// =============================================
// Billing API
// =============================================

export async function recordOrderPayment(
  orderId: string,
  paymentMethod: 'cash' | 'upi' | 'card'
): Promise<{
  orderId: string;
  orderNumber: string;
  paymentStatus: 'paid';
  paymentMethod: 'cash' | 'upi' | 'card';
}> {
  return apiRequest(`/billing/order/${orderId}/pay`, {
    method: 'PATCH',
    body: JSON.stringify({ paymentMethod }),
  });
}

export async function fetchBillingSummary(): Promise<BillingSummary> {
  return apiRequest<BillingSummary>('/billing/summary');
}

export async function fetchFinancialReport(
  period: FinancialPeriod = 'monthly'
): Promise<FinancialReport> {
  return apiRequest<FinancialReport>(`/billing/financials?period=${encodeURIComponent(period)}`);
}

// =============================================
// Store Staff API (Owner only)
// =============================================

export async function fetchStaff(): Promise<StoreStaff[]> {
  return apiRequest<StoreStaff[]>('/staff');
}

export async function createStaff(data: {
  name: string;
  email: string;
  password: string;
  role: StaffRole;
}): Promise<StoreStaff> {
  return apiRequest<StoreStaff>('/staff', {
    method: 'POST',
    body: JSON.stringify(data),
  });
}

export async function updateStaff(
  id: string,
  data: Partial<{
    name: string;
    email: string;
    password: string;
    role: StaffRole;
  }>
): Promise<StoreStaff> {
  return apiRequest<StoreStaff>(`/staff/${id}`, {
    method: 'PUT',
    body: JSON.stringify(data),
  });
}

export async function deleteStaff(id: string): Promise<void> {
  await apiRequest<unknown>(`/staff/${id}`, {
    method: 'DELETE',
  });
}

// =============================================
// Store Notifications API (All Staff & Owner)
// =============================================

export async function fetchNotifications(): Promise<StoreNotification[]> {
  return apiRequest<StoreNotification[]>('/notifications');
}

export async function markNotificationRead(
  id: string,
  resolved = true
): Promise<StoreNotification> {
  return apiRequest<StoreNotification>(`/notifications/${encodeURIComponent(id)}/read`, {
    method: 'PATCH',
    body: JSON.stringify({ resolved }),
  });
}

export async function markAllNotificationsRead(): Promise<StoreNotification[]> {
  return apiRequest<StoreNotification[]>('/notifications/read-all', {
    method: 'PATCH',
    body: JSON.stringify({}),
  });
}
