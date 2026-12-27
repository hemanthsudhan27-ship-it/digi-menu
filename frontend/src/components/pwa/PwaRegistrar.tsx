'use client';

import { useEffect, useState } from 'react';
import { Download, X } from 'lucide-react';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

const DISMISS_KEY = 'digimenu_pwa_install_dismissed';

export default function PwaRegistrar() {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined') return;

    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('/sw.js', { scope: '/' }).catch((err) => {
        console.warn('Service worker registration failed:', err);
      });
    }

    const handleBeforeInstallPrompt = (e: Event) => {
      e.preventDefault();
      try {
        if (sessionStorage.getItem(DISMISS_KEY) === '1') return;
      } catch {
        // ignore storage restriction
      }
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };

    const handleAppInstalled = () => {
      setDeferredPrompt(null);
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    window.addEventListener('appinstalled', handleAppInstalled);

    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
      window.removeEventListener('appinstalled', handleAppInstalled);
    };
  }, []);

  const handleInstallClick = async () => {
    if (!deferredPrompt) return;
    await deferredPrompt.prompt();
    const choice = await deferredPrompt.userChoice;
    if (choice.outcome === 'accepted') {
      setDeferredPrompt(null);
    }
  };

  const handleDismiss = () => {
    setDismissed(true);
    try {
      sessionStorage.setItem(DISMISS_KEY, '1');
    } catch {
      // ignore
    }
  };

  if (!deferredPrompt || dismissed) return null;

  return (
    <div className="fixed bottom-[max(4.75rem,calc(env(safe-area-inset-bottom)+4.5rem))] right-3 sm:bottom-5 sm:right-5 z-30 print:hidden animate-in fade-in slide-in-from-bottom-3">
      <div className="bg-white/95 backdrop-blur-md border border-orange-200 shadow-lg rounded-2xl p-2 pl-3 flex items-center gap-2">
        <button
          type="button"
          onClick={handleInstallClick}
          className="inline-flex items-center gap-1.5 text-xs font-bold text-orange-600 hover:text-orange-700"
        >
          <Download size={14} />
          <span>Install DigiMenu App</span>
        </button>
        <button
          type="button"
          onClick={handleDismiss}
          aria-label="Dismiss install prompt"
          className="p-1 text-gray-400 hover:text-gray-600 rounded-lg"
        >
          <X size={13} />
        </button>
      </div>
    </div>
  );
}
