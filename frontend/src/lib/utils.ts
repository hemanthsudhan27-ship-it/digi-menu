// =============================================
// Utility / Helper functions
// =============================================

/**
 * Format a number as Indian Rupee currency string.
 * e.g. 1200 -> "₹1,200"
 */
export function formatCurrency(amount: number): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(amount);
}

/**
 * Returns time elapsed since a given date as a human-readable string.
 * e.g. "5 min ago", "2 hr ago"
 */
export function timeAgo(date: Date | string): string {
  const d = typeof date === 'string' ? new Date(date) : date;
  const now = new Date();
  const diffMs = now.getTime() - d.getTime();
  const diffMins = Math.floor(diffMs / 60000);

  if (diffMins < 1) return 'Just now';
  if (diffMins < 60) return `${diffMins} min ago`;
  const diffHrs = Math.floor(diffMins / 60);
  if (diffHrs < 24) return `${diffHrs} hr ago`;
  return `${Math.floor(diffHrs / 24)} days ago`;
}

/**
 * Calculates cart total from items.
 */
export function calcCartTotal(items: { price: number; quantity: number }[]): number {
  return items.reduce((acc, item) => acc + item.price * item.quantity, 0);
}

/**
 * Calculates tax at a given rate (default 5%).
 */
export function calcTax(subtotal: number, rate = 0.05): number {
  return Math.round(subtotal * rate);
}

/**
 * Generates a simple unique ID string (for client-side use only).
 */
export function generateId(prefix = 'id'): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

/**
 * Returns badge color classes based on order status.
 */
export function getStatusColor(status: string): string {
  switch (status.toLowerCase()) {
    case 'received':
    case 'new':
      return 'bg-blue-100 text-blue-800';
    case 'preparing':
      return 'bg-yellow-100 text-yellow-800';
    case 'ready':
      return 'bg-purple-100 text-purple-800';
    case 'served':
    case 'completed':
      return 'bg-green-100 text-green-800';
    case 'cancelled':
      return 'bg-red-100 text-red-800';
    default:
      return 'bg-gray-100 text-gray-700';
  }
}
