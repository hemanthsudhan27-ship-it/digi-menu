'use client';

import Link from 'next/link';
import { WifiOff, RefreshCw, Home } from 'lucide-react';

export default function OfflinePage() {
  return (
    <div className="min-h-dvh bg-[#f8f9fa] flex items-center justify-center p-4">
      <div className="w-full max-w-sm bg-white rounded-3xl p-6 sm:p-8 shadow-sm border border-gray-100 text-center">
        <div className="w-16 h-16 bg-orange-50 text-orange-500 rounded-3xl flex items-center justify-center mx-auto mb-4 border border-orange-100">
          <WifiOff size={30} />
        </div>
        <h1 className="text-xl font-black text-gray-900">You&apos;re Offline</h1>
        <p className="text-xs text-gray-500 mt-1.5 leading-relaxed">
          DigiMenu needs an active internet or cafe Wi‑Fi connection to sync live menu stock and kitchen orders.
        </p>

        <div className="mt-6 space-y-2.5">
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="w-full bg-orange-500 hover:bg-orange-600 text-white font-bold py-3 px-4 rounded-2xl text-xs flex items-center justify-center gap-2 shadow-sm transition-colors"
          >
            <RefreshCw size={15} /> Try Reconnecting
          </button>
          <Link
            href="/"
            className="w-full bg-gray-100 hover:bg-gray-200 text-gray-700 font-bold py-3 px-4 rounded-2xl text-xs flex items-center justify-center gap-2 transition-colors"
          >
            <Home size={15} /> Go to Home Portal
          </Link>
        </div>
      </div>
    </div>
  );
}
