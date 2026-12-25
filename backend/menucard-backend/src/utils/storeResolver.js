const jwt = require('jsonwebtoken');
const { prisma } = require('../config/db');

async function getDefaultStore() {
  let store = await prisma.store.findFirst({
    where: { isDefault: true },
  });
  if (!store) {
    store = await prisma.store.findFirst({
      orderBy: { createdAt: 'asc' },
    });
  }
  if (!store) {
    store = await prisma.store.create({
      data: {
        name: 'DigiMenu Flagship Cafe',
        slug: 'default',
        isDefault: true,
        isActive: true,
        plan: 'enterprise',
      },
    });
  }
  return store;
}

async function resolvePublicStore(req) {
  const candidate =
    req.query?.store ||
    req.query?.storeSlug ||
    req.query?.storeId ||
    req.body?.storeSlug ||
    req.body?.storeId;

  if (candidate) {
    const str = String(candidate).trim();
    const store = await prisma.store.findFirst({
      where: {
        OR: [{ id: str }, { slug: str.toLowerCase() }],
      },
    });
    return store;
  }

  return getDefaultStore();
}

/**
 * Resolves the store for routes that can be called either by a logged-in Store Owner
 * (via Bearer JWT) OR publicly by a Customer (via ?store=slug / default store).
 */
async function resolveStoreForRequest(req) {
  if (req.user?.storeId) {
    const s = await prisma.store.findUnique({ where: { id: req.user.storeId } });
    if (s) return s;
  }

  const candidate =
    req.query?.store ||
    req.query?.storeSlug ||
    req.query?.storeId ||
    req.body?.storeSlug ||
    req.body?.storeId;

  if (candidate) {
    return resolvePublicStore(req);
  }

  if (req.headers.authorization && req.headers.authorization.startsWith('Bearer ')) {
    try {
      const token = req.headers.authorization.split(' ')[1];
      const decoded = jwt.verify(
        token,
        process.env.JWT_SECRET || 'super_secret_jwt_key_cafe_menu_2026'
      );
      if (decoded.storeId) {
        const s = await prisma.store.findUnique({ where: { id: decoded.storeId } });
        if (s) return s;
      }
      if (decoded.id) {
        const admin = await prisma.admin.findUnique({
          where: { id: decoded.id },
          include: { store: true },
        });
        if (admin?.store) return admin.store;
      }
    } catch {
      // ignore invalid optional token on public GET
    }
  }

  return getDefaultStore();
}

module.exports = { getDefaultStore, resolvePublicStore, resolveStoreForRequest };
