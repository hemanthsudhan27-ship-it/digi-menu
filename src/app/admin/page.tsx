import { mockMenuItems, mockOrders, mockTables } from '@/lib/mockData';
import { formatCurrency } from '@/lib/utils';
import { UtensilsCrossed, ClipboardList, TableProperties, TrendingUp } from 'lucide-react';

export default function AdminDashboardPage() {
  const totalItems = mockMenuItems.length;
  const outOfStockCount = mockMenuItems.filter((i) => i.isOutOfStock).length;
  const activeOrders = mockOrders.filter((o) => o.status !== 'Served').length;
  const occupiedTables = mockTables.filter((t) => t.isOccupied).length;
  const totalRevenue = mockOrders
    .filter((o) => o.status === 'Served')
    .reduce((acc, o) => acc + o.totalAmount, 0);

  const stats = [
    {
      label: 'Menu Items',
      value: totalItems,
      sub: `${outOfStockCount} out of stock`,
      icon: UtensilsCrossed,
      color: 'bg-blue-500',
    },
    {
      label: 'Active Orders',
      value: activeOrders,
      sub: 'New + Preparing',
      icon: ClipboardList,
      color: 'bg-yellow-500',
    },
    {
      label: 'Occupied Tables',
      value: `${occupiedTables} / ${mockTables.length}`,
      sub: 'Currently in use',
      icon: TableProperties,
      color: 'bg-purple-500',
    },
    {
      label: "Today's Revenue",
      value: formatCurrency(totalRevenue),
      sub: 'From served orders',
      icon: TrendingUp,
      color: 'bg-green-500',
    },
  ];

  return (
    <div>
      <h2 className="text-2xl font-bold text-gray-800 mb-1">Dashboard</h2>
      <p className="text-sm text-gray-500 mb-6">Welcome back! Here&apos;s what&apos;s happening at the cafe.</p>

      {/* Stats Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 mb-8">
        {stats.map(({ label, value, sub, icon: Icon, color }) => (
          <div key={label} className="bg-white rounded-xl shadow-sm p-5 flex items-start gap-4">
            <div className={`${color} text-white p-3 rounded-lg`}>
              <Icon size={22} />
            </div>
            <div>
              <p className="text-sm text-gray-500">{label}</p>
              <p className="text-2xl font-bold text-gray-800">{value}</p>
              <p className="text-xs text-gray-400 mt-0.5">{sub}</p>
            </div>
          </div>
        ))}
      </div>

      {/* Recent Orders */}
      <div className="bg-white rounded-xl shadow-sm p-5">
        <h3 className="font-semibold text-gray-700 mb-4">Recent Orders</h3>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-gray-500 border-b">
                <th className="pb-2 font-medium">Order ID</th>
                <th className="pb-2 font-medium">Table</th>
                <th className="pb-2 font-medium">Items</th>
                <th className="pb-2 font-medium">Total</th>
                <th className="pb-2 font-medium">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50">
              {mockOrders.map((order) => (
                <tr key={order.id} className="hover:bg-gray-50">
                  <td className="py-3 font-mono text-xs text-gray-500">{order.id}</td>
                  <td className="py-3 font-semibold">Table {order.tableId.replace('table-', '')}</td>
                  <td className="py-3 text-gray-600">{order.items.length} items</td>
                  <td className="py-3 font-semibold">{formatCurrency(order.totalAmount)}</td>
                  <td className="py-3">
                    <span
                      className={`px-2 py-1 rounded-full text-xs font-medium
                        ${order.status === 'New' ? 'bg-blue-100 text-blue-700' : ''}
                        ${order.status === 'Preparing' ? 'bg-yellow-100 text-yellow-700' : ''}
                        ${order.status === 'Served' ? 'bg-green-100 text-green-700' : ''}
                      `}
                    >
                      {order.status}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
