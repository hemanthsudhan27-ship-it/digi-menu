import Link from 'next/link';
import { mockTables } from '@/lib/mockData';
import { Smartphone, LayoutDashboard, Utensils, QrCode } from 'lucide-react';

export default function Home() {
  return (
    <div className="min-h-screen bg-[#f8f9fa] flex flex-col items-center justify-center p-4">
      <div className="w-full max-w-md bg-white rounded-3xl p-6 sm:p-8 shadow-sm border border-gray-100 text-center">
        {/* Logo */}
        <div className="w-16 h-16 bg-gradient-to-tr from-orange-500 to-amber-500 rounded-3xl flex items-center justify-center text-3xl mx-auto shadow-lg shadow-orange-500/25 mb-4">
          ☕
        </div>
        <h1 className="text-2xl font-black text-gray-900 tracking-tight">DigiMenu Cafe</h1>
        <p className="text-xs text-gray-500 mt-1 max-w-xs mx-auto">
          Contactless Mobile Digital Menu & Table Management System
        </p>

        {/* Customer Experience Link */}
        <div className="mt-8 text-left">
          <label className="text-[11px] font-extrabold uppercase tracking-wider text-gray-400 block mb-2.5 flex items-center gap-1.5">
            <Smartphone size={13} className="text-orange-500" />
            Customer Mobile Experience (Select Table):
          </label>
          <div className="grid grid-cols-3 gap-2.5">
            {mockTables.map((t) => (
              <Link
                key={t.id}
                href={`/${t.number}`}
                className="py-3 px-2 bg-orange-50 hover:bg-orange-100 text-orange-950 font-extrabold text-xs rounded-2xl border border-orange-200/60 transition-all active:scale-95 text-center flex flex-col items-center justify-center gap-0.5 shadow-xs"
              >
                <span>Table {t.number}</span>
                <span className="text-[10px] font-normal text-orange-700/80">
                  {t.isOccupied ? 'Occupied' : `${t.capacity} seats`}
                </span>
              </Link>
            ))}
          </div>
        </div>

        {/* Admin Links */}
        <div className="mt-8 pt-6 border-t border-gray-100 flex flex-col gap-2">
          <Link
            href="/admin"
            className="w-full py-3 px-4 bg-gray-900 hover:bg-black text-white rounded-2xl font-bold text-xs flex items-center justify-center gap-2 transition-all shadow-sm"
          >
            <LayoutDashboard size={15} /> Admin Dashboard
          </Link>
          <div className="grid grid-cols-2 gap-2">
            <Link
              href="/admin/orders"
              className="py-2.5 px-3 bg-gray-50 hover:bg-gray-100 text-gray-700 rounded-xl font-bold text-xs flex items-center justify-center gap-1.5 border border-gray-200 transition-colors"
            >
              <Utensils size={13} /> Live Orders
            </Link>
            <Link
              href="/admin/qr"
              className="py-2.5 px-3 bg-gray-50 hover:bg-gray-100 text-gray-700 rounded-xl font-bold text-xs flex items-center justify-center gap-1.5 border border-gray-200 transition-colors"
            >
              <QrCode size={13} /> Table QRs
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
