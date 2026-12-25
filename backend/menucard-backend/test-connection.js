require('dotenv').config();
const { prisma, connectDB } = require('./src/config/db');

async function test() {
  console.log('Testing connection to Neon PostgreSQL...');
  await connectDB();

  // Test table queries
  const tableCount = await prisma.table.count();
  const categoryCount = await prisma.category.count();
  const menuCount = await prisma.menuItem.count();
  const adminCount = await prisma.admin.count();
  const orderCount = await prisma.order.count();

  console.log('--- Current Neon Database Summary ---');
  console.log(`Admins: ${adminCount}`);
  console.log(`Tables: ${tableCount}`);
  console.log(`Categories: ${categoryCount}`);
  console.log(`Menu Items: ${menuCount}`);
  console.log(`Orders: ${orderCount}`);

  // If tables is 0, let's seed initial default tables (1 to 6) like in mockData
  if (tableCount === 0) {
    console.log('Seeding initial cafe tables (1-6)...');
    const QRCode = require('qrcode');
    for (let i = 1; i <= 6; i++) {
      const qrCodeUrl = await QRCode.toDataURL(`http://localhost:3000/menu?table=${i}`);
      await prisma.table.create({
        data: {
          tableNo: i,
          capacity: i === 6 ? 8 : i % 2 === 0 ? 4 : 2,
          status: 'available',
          qrCodeUrl,
        },
      });
    }
    console.log('Tables seeded successfully!');
  }

  // If categories is 0, let's seed standard cafe categories
  if (categoryCount === 0) {
    console.log('Seeding initial categories...');
    const defaultCategories = ['Beverages', 'Starters', 'Main Course', 'Desserts', 'Snacks', 'Specials'];
    for (let idx = 0; idx < defaultCategories.length; idx++) {
      await prisma.category.create({
        data: {
          name: defaultCategories[idx],
          order: idx + 1,
          isActive: true,
        },
      });
    }
    console.log('Categories seeded successfully!');
  }

  console.log('Neon PostgreSQL database is connected and ready to use!');
  await prisma.$disconnect();
}

test().catch(async (e) => {
  console.error('Test failed:', e);
  await prisma.$disconnect();
  process.exit(1);
});
