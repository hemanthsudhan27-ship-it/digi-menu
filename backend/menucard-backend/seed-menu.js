require('dotenv').config();
const { prisma } = require('./src/config/db');

const menuItemsData = [
  {
    name: 'Masala Chai',
    description: 'Traditional Indian spiced tea brewed with fresh ginger, crushed cardamom & aromatic cinnamon.',
    price: 60,
    categoryName: 'Beverages',
    isVeg: true,
    inStock: true,
    isBestseller: true,
    image: 'https://images.unsplash.com/photo-1576092768241-dec231879fc3?auto=format&fit=crop&w=400&q=80',
  },
  {
    name: 'Cold Coffee',
    description: 'Rich blended espresso coffee with creamy milk and ice, topped with chocolate drizzle.',
    price: 120,
    categoryName: 'Beverages',
    isVeg: true,
    inStock: true,
    isBestseller: true,
    image: 'https://images.unsplash.com/photo-1517701604599-bb29b565090c?auto=format&fit=crop&w=400&q=80',
  },
  {
    name: 'Paneer Tikka',
    description: 'Marinated cottage cheese cubes chargrilled in tandoor with capsicum, onion & mint chutney.',
    price: 220,
    categoryName: 'Starters',
    isVeg: true,
    inStock: true,
    isBestseller: true,
    image: 'https://images.unsplash.com/photo-1599488615731-7e5c2823ff28?auto=format&fit=crop&w=400&q=80',
  },
  {
    name: 'Smoky Chicken Wings',
    description: 'Crispy fried chicken wings tossed in rich house BBQ glaze with toasted sesame.',
    price: 280,
    categoryName: 'Starters',
    isVeg: false,
    inStock: true,
    isBestseller: false,
    image: 'https://images.unsplash.com/photo-1567620832903-9fc6debc209f?auto=format&fit=crop&w=400&q=80',
  },
  {
    name: 'Classic Veg Burger',
    description: 'Crispy herb potato & pea patty with cheddar cheese, fresh iceberg lettuce, and tangy sauce.',
    price: 160,
    categoryName: 'Snacks',
    isVeg: true,
    inStock: true,
    isBestseller: false,
    image: 'https://images.unsplash.com/photo-1568901346375-23c9450c58cd?auto=format&fit=crop&w=400&q=80',
  },
  {
    name: 'Penne Arrabbiata',
    description: 'Al dente penne in robust crushed San Marzano tomato sauce, garlic flakes, and fresh basil.',
    price: 240,
    categoryName: 'Main Course',
    isVeg: true,
    inStock: false,
    isBestseller: false,
    image: 'https://images.unsplash.com/photo-1621996346565-e3d5d6281728?auto=format&fit=crop&w=400&q=80',
  },
  {
    name: 'Chocolate Lava Cake',
    description: 'Warm dark chocolate souffle cake with a molten fudge core, served with vanilla bean ice cream.',
    price: 180,
    categoryName: 'Desserts',
    isVeg: true,
    inStock: true,
    isBestseller: true,
    image: 'https://images.unsplash.com/photo-1606313564200-e75d5e30476c?auto=format&fit=crop&w=400&q=80',
  },
  {
    name: 'Club House Sandwich',
    description: 'Triple-decker toasted sourdough sandwich layered with grilled chicken, fried egg, lettuce & mayo.',
    price: 200,
    categoryName: 'Snacks',
    isVeg: false,
    inStock: true,
    isBestseller: false,
    image: 'https://images.unsplash.com/photo-1528735602780-2552fd46c7af?auto=format&fit=crop&w=400&q=80',
  },
  {
    name: 'Alphonso Mango Lassi',
    description: 'Velvety chilled churned yogurt blended with authentic sweet Alphonso mango pulp and pistachio.',
    price: 100,
    categoryName: 'Beverages',
    isVeg: true,
    inStock: true,
    isBestseller: false,
    image: 'https://images.unsplash.com/photo-1546173159-315724a31696?auto=format&fit=crop&w=400&q=80',
  },
  {
    name: "Royal Chef's Thali",
    description: 'Deluxe platter with Dal Makhani, Shahi Paneer, Jeera Rice, 2 Butter Naan, Raita, and Gulab Jamun.',
    price: 350,
    categoryName: 'Specials',
    isVeg: true,
    inStock: true,
    isBestseller: true,
    image: 'https://images.unsplash.com/photo-1546833999-b9f581a1996d?auto=format&fit=crop&w=400&q=80',
  },
];

async function seed() {
  console.log('Seeding menu items into Neon PostgreSQL...');
  await prisma.$connect();

  for (const item of menuItemsData) {
    let cat = await prisma.category.findUnique({
      where: { name: item.categoryName },
    });

    if (!cat) {
      cat = await prisma.category.create({
        data: {
          name: item.categoryName,
          order: 1,
          isActive: true,
        },
      });
    }

    const existingItem = await prisma.menuItem.findFirst({
      where: { name: item.name },
    });

    if (!existingItem) {
      await prisma.menuItem.create({
        data: {
          name: item.name,
          description: item.description,
          price: item.price,
          categoryId: cat.id,
          isVeg: item.isVeg,
          inStock: item.inStock,
          isBestseller: item.isBestseller,
          image: item.image,
        },
      });
      console.log(`Created menu item: ${item.name}`);
    }
  }

  const count = await prisma.menuItem.count();
  console.log(`Total menu items in Neon DB: ${count}`);
  await prisma.$disconnect();
}

seed().catch(async (e) => {
  console.error(e);
  await prisma.$disconnect();
  process.exit(1);
});
