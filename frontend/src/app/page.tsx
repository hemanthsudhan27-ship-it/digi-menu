'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { fetchPublicStores } from '@/lib/api';
import type { PublicStoreWithTables } from '@/types';
import {
  Smartphone,
  LayoutDashboard,
  Utensils,
  QrCode,
  RefreshCw,
  AlertCircle,
  LogIn,
  Store,
} from 'lucide-react';

export default function Home() {
  const [stores, setStores] = useState<PublicStoreWithTables[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadStores = () => {
    setLoading(true);
    setError(null);
    fetchPublicStores()
      .then((data) => {
        setStores(data);
        setError(null);
      })
      .catch((err) => {
        setError(err instanceof Error ? err.message : 'Unable to reach backend server');
      })
      .finally(() => {
        setLoading(false);
      });
  };

  useEffect(() => {
    let active = true;
    fetchPublicStores()
      .then((data) => {
        if (active) {
          setStores(data);
          setError(null);
        }
      })
      .catch((err) => {
        if (active) {
          setError(err instanceof Error ? err.message : 'Unable to reach backend server');
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  return (
    <div className="min-h-dvh bg-[#f8f9fa] flex flex-col items-center justify-center p-3 sm:p-4">
      <div className="w-full max-w-lg sm:max-w-xl bg-white rounded-3xl p-5 sm:p-8 shadow-sm border border-gray-100 text-center">
        {/* Logo */}
        <div className="w-16 h-16 bg-gradient-to-tr from-orange-500 to-amber-500 rounded-3xl flex items-center justify-center text-3xl mx-auto shadow-lg shadow-orange-500/25 mb-4">
          ☕
        </div>
        <h1 className="text-2xl font-black text-gray-900 tracking-tight">DigiMenu Enterprise</h1>
        <p className="text-xs text-gray-500 mt-1 max-w-xs mx-auto">
          Contactless Mobile Digital Menu &amp; Multi-Store Management System
        </p>

        {/* Stores & Tables */}
        <div className="mt-7 text-left space-y-5">
          <div className="flex items-center justify-between">
            <label className="text-[11px] font-extrabold uppercase tracking-wider text-gray-400 flex items-center gap-1.5">
              <Smartphone size={13} className="text-orange-500" />
              Customer Mobile Experience (Select Store &amp; Table):
            </label>
            <button
              onClick={loadStores}
              title="Refresh stores"
              className="text-gray-400 hover:text-gray-700 p-1 rounded-lg transition-colors"
            >
              <RefreshCw size={12} className={loading ? 'animate-spin' : ''} />
            </button>
          </div>

          {loading ? (
            <div className="grid grid-cols-2 min-[400px]:grid-cols-3 gap-2.5">
              {[1, 2, 3, 4, 5, 6].map((n) => (
                <div key={n} className="h-14 bg-gray-100 rounded-2xl animate-pulse" />
              ))}
            </div>
          ) : error ? (
            <div className="bg-red-50 border border-red-200 rounded-2xl p-3 text-center">
              <p className="text-xs text-red-700 font-semibold flex items-center justify-center gap-1.5">
                <AlertCircle size={14} /> Backend offline
              </p>
              <p className="text-[11px] text-red-500 mt-0.5">{error}</p>
              <button
                onClick={loadStores}
                className="mt-2 text-[11px] font-bold bg-red-600 text-white px-3 py-1 rounded-lg hover:bg-red-700"
              >
                Retry Connection
              </button>
            </div>
          ) : stores.length === 0 ? (
            <p className="text-xs text-gray-400 text-center py-4">
              No active stores configured yet.
            </p>
          ) : (
            stores.map((store) => (
              <div key={store.id} className="bg-gray-50/70 rounded-2xl p-3.5 border border-gray-100">
                <div className="flex items-center justify-between gap-2 mb-2.5">
                  <span className="text-xs font-extrabold text-gray-800 flex items-center gap-1.5 min-w-0 truncate">
                    <Store size={13} className="text-orange-500 flex-shrink-0" />
                    <span className="truncate">{store.name}</span>
                  </span>
                  <span className="text-[10px] font-mono text-gray-400 flex-shrink-0">/{store.slug}</span>
                </div>
                {store.tables.length === 0 ? (
                  <p className="text-[11px] text-gray-400">No tables added yet.</p>
                ) : (
                  <div className="grid grid-cols-2 min-[400px]:grid-cols-3 gap-2">
                    {store.tables.map((t) => {
                      const href = store.isDefault ? `/${t.tableNo}` : `/s/${store.slug}/${t.tableNo}`;
                      return (
                        <Link
                          key={t.id}
                          href={href}
                          className="py-2.5 px-2 bg-orange-50 hover:bg-orange-100 text-orange-950 font-extrabold text-xs rounded-xl border border-orange-200/60 transition-all active:scale-95 text-center flex flex-col items-center justify-center gap-0.5 shadow-xs"
                        >
                          <span>Table {t.tableNo}</span>
                          <span className="text-[10px] font-normal text-orange-700/80">
                            {t.status !== 'available' ? 'Occupied' : `${t.capacity} seats`}
                          </span>
                        </Link>
                      );
                    })}
                  </div>
                )}
              </div>
            ))
          )}
        </div>

        {/* Admin Links */}
        <div className="mt-7 pt-6 border-t border-gray-100 flex flex-col gap-2">
          <div className="grid grid-cols-1 min-[360px]:grid-cols-2 gap-2">
            <Link
              href="/admin/login"
              className="py-3 px-4 bg-orange-500 hover:bg-orange-600 text-white rounded-2xl font-bold text-xs flex items-center justify-center gap-2 transition-all shadow-sm"
            >
              <LogIn size={15} /> Store Owner Login
            </Link>
            <Link
              href="/admin"
              className="py-3 px-4 bg-gray-900 hover:bg-black text-white rounded-2xl font-bold text-xs flex items-center justify-center gap-2 transition-all shadow-sm"
            >
              <LayoutDashboard size={15} /> Admin Panel
            </Link>
          </div>
          <div className="grid grid-cols-1 min-[360px]:grid-cols-2 gap-2">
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
