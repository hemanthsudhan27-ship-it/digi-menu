const { PrismaClient } = require('@prisma/client');

const prisma = new PrismaClient({
  log: process.env.NODE_ENV === 'development' ? ['warn', 'error'] : ['error'],
});

const connectDB = async () => {
  try {
    await prisma.$connect();
    console.log('[Database] PostgreSQL (Neon) Connected successfully via Prisma');
  } catch (error) {
    console.error(`[Database Error] PostgreSQL connection failed: ${error.message}`);
    console.warn(`[Database Warning]: Please check your DATABASE_URL in backend/.env`);
  }
};

module.exports = { prisma, connectDB };
