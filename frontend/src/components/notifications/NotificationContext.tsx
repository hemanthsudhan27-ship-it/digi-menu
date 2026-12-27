'use client';

import {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
  useMemo,
} from 'react';
import {
  fetchNotifications,
  markNotificationRead,
  markAllNotificationsRead,
} from '@/lib/api';
import { getSocket } from '@/lib/socket';
import type { StoreNotification } from '@/types';

interface NotificationContextValue {
  notifications: StoreNotification[];
  unreadCount: number;
  customerUnreadCount: number;
  loading: boolean;
  error: string | null;
  refresh: () => Promise<void>;
  markRead: (id: string, resolved?: boolean) => Promise<void>;
  markAllRead: () => Promise<void>;
}

const NotificationContext = createContext<NotificationContextValue | null>(null);

export function NotificationProvider({
  storeId,
  children,
}: {
  storeId?: string | null;
  children: React.ReactNode;
}) {
  const [notifications, setNotifications] = useState<StoreNotification[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    setError(null);
    try {
      const list = await fetchNotifications();
      setNotifications(list);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load notifications');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    fetchNotifications()
      .then((list) => {
        if (!active) return;
        setNotifications(list);
        setError(null);
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : 'Failed to load notifications');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    const socket = getSocket();

    const onCreated = (incoming: StoreNotification) => {
      if (!incoming?.id) return;
      if (storeId && incoming.storeId && incoming.storeId !== storeId) return;
      setNotifications((prev) => {
        const filtered = prev.filter((n) => n.id !== incoming.id);
        return [incoming, ...filtered].slice(0, 120);
      });
    };

    const onUpdated = (updated: StoreNotification) => {
      if (!updated?.id) return;
      if (storeId && updated.storeId && updated.storeId !== storeId) return;
      setNotifications((prev) => prev.map((n) => (n.id === updated.id ? updated : n)));
    };

    const onReadAll = (payload?: { storeId?: string }) => {
      if (storeId && payload?.storeId && payload.storeId !== storeId) return;
      setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
    };

    const onReconnect = () => {
      fetchNotifications()
        .then((list) => {
          if (active) setNotifications(list);
        })
        .catch(() => {});
    };

    socket.on('store_notification', onCreated);
    socket.on('store_notification_updated', onUpdated);
    socket.on('store_notifications_read_all', onReadAll);
    socket.io.on('reconnect', onReconnect);

    return () => {
      active = false;
      socket.off('store_notification', onCreated);
      socket.off('store_notification_updated', onUpdated);
      socket.off('store_notifications_read_all', onReadAll);
      socket.io.off('reconnect', onReconnect);
    };
  }, [storeId]);

  const markRead = useCallback(async (id: string, resolved = true) => {
    setNotifications((prev) =>
      prev.map((n) => (n.id === id ? { ...n, read: true, resolved: resolved || n.resolved } : n))
    );
    try {
      const updated = await markNotificationRead(id, resolved);
      setNotifications((prev) => prev.map((n) => (n.id === updated.id ? updated : n)));
    } catch {
      // ignore transient error
    }
  }, []);

  const markAllRead = useCallback(async () => {
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
    try {
      const updated = await markAllNotificationsRead();
      setNotifications(updated);
    } catch {
      // ignore transient error
    }
  }, []);

  const unreadCount = useMemo(
    () => notifications.filter((n) => !n.read).length,
    [notifications]
  );

  const customerUnreadCount = useMemo(
    () =>
      notifications.filter(
        (n) => !n.read && (n.source === 'customer' || n.type === 'waiter_call' || n.type === 'bill_request')
      ).length,
    [notifications]
  );

  const value = useMemo<NotificationContextValue>(
    () => ({
      notifications,
      unreadCount,
      customerUnreadCount,
      loading,
      error,
      refresh,
      markRead,
      markAllRead,
    }),
    [notifications, unreadCount, customerUnreadCount, loading, error, refresh, markRead, markAllRead]
  );

  return <NotificationContext.Provider value={value}>{children}</NotificationContext.Provider>;
}

export function useStoreNotifications() {
  const ctx = useContext(NotificationContext);
  if (!ctx) {
    return {
      notifications: [] as StoreNotification[],
      unreadCount: 0,
      customerUnreadCount: 0,
      loading: false,
      error: null,
      refresh: async () => {},
      markRead: async () => {},
      markAllRead: async () => {},
    };
  }
  return ctx;
}
