const { prisma } = require('../config/db');
const { getDefaultStore } = require('./storeResolver');

const MAX_NOTIFICATIONS_PER_STORE = 120;
const notificationsByStore = new Map();
const hydratedStores = new Set();

function makeId() {
  return `notif_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

async function resolveTargetStoreId(storeId, storeSlug) {
  if (storeId) return storeId;
  if (storeSlug) {
    const store = await prisma.store.findFirst({
      where: { OR: [{ slug: storeSlug }, { id: storeSlug }] },
      select: { id: true },
    });
    if (store) return store.id;
  }
  const def = await getDefaultStore();
  return def.id;
}

function pushToStoreBuffer(storeId, notif) {
  const existing = notificationsByStore.get(storeId) || [];
  const deduped = existing.filter((n) => n.id !== notif.id);
  const next = [notif, ...deduped].slice(0, MAX_NOTIFICATIONS_PER_STORE);
  notificationsByStore.set(storeId, next);
  return notif;
}

async function recordNotification({
  id,
  storeId,
  storeSlug,
  type = 'waiter_call',
  title,
  message,
  tableNo = null,
  orderNumber = null,
  reason = null,
  source = 'customer',
}) {
  const resolvedStoreId = await resolveTargetStoreId(storeId, storeSlug);
  const notif = {
    id: id || makeId(),
    storeId: resolvedStoreId,
    type,
    title: title || 'Customer Notification',
    message: message || '',
    tableNo: tableNo !== undefined ? tableNo : null,
    orderNumber: orderNumber || null,
    reason: reason || null,
    source,
    read: false,
    resolved: false,
    resolvedBy: null,
    createdAt: new Date().toISOString(),
  };
  return pushToStoreBuffer(resolvedStoreId, notif);
}

async function hydrateStoreFromRecentOrders(storeId) {
  if (hydratedStores.has(storeId)) return;
  hydratedStores.add(storeId);

  try {
    const recentOrders = await prisma.order.findMany({
      where: { storeId },
      include: {
        table: { select: { tableNo: true } },
        items: { select: { id: true } },
      },
      orderBy: { createdAt: 'desc' },
      take: 20,
    });

    const existing = notificationsByStore.get(storeId) || [];
    const existingIds = new Set(existing.map((n) => n.id));
    const seeded = [...existing];

    for (const ord of recentOrders) {
      const seedId = `ord_notif_${ord.id}`;
      if (existingIds.has(seedId)) continue;
      seeded.push({
        id: seedId,
        storeId,
        type: 'new_order',
        title: `Customer Order ${ord.orderNumber}`,
        message: `Table ${ord.table?.tableNo ?? '?'} ordered ${ord.items?.length || 0} item(s)`,
        tableNo: ord.table?.tableNo ?? null,
        orderNumber: ord.orderNumber,
        reason: null,
        source: 'customer',
        read: ['completed', 'cancelled'].includes(ord.status),
        resolved: ['completed', 'cancelled'].includes(ord.status),
        resolvedBy: null,
        createdAt: ord.createdAt.toISOString(),
      });
    }

    seeded.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
    notificationsByStore.set(storeId, seeded.slice(0, MAX_NOTIFICATIONS_PER_STORE));
  } catch (err) {
    console.warn('[NotificationStore] Failed to hydrate recent orders:', err.message);
  }
}

async function getStoreNotifications(storeId) {
  const resolvedStoreId = await resolveTargetStoreId(storeId);
  await hydrateStoreFromRecentOrders(resolvedStoreId);
  return notificationsByStore.get(resolvedStoreId) || [];
}

function markNotificationRead(storeId, id, { resolved = false, resolvedBy = null } = {}) {
  const list = notificationsByStore.get(storeId) || [];
  let updatedItem = null;
  const next = list.map((item) => {
    if (item.id !== id) return item;
    updatedItem = {
      ...item,
      read: true,
      resolved: resolved ? true : item.resolved,
      resolvedBy: resolved && resolvedBy ? resolvedBy : item.resolvedBy,
    };
    return updatedItem;
  });
  notificationsByStore.set(storeId, next);
  return updatedItem;
}

function markAllNotificationsRead(storeId, resolvedBy = null) {
  const list = notificationsByStore.get(storeId) || [];
  const next = list.map((item) => ({
    ...item,
    read: true,
    resolvedBy: item.resolvedBy || resolvedBy,
  }));
  notificationsByStore.set(storeId, next);
  return next;
}

module.exports = {
  recordNotification,
  getStoreNotifications,
  markNotificationRead,
  markAllNotificationsRead,
};
