const { closeDatabase, connectDatabase, getDatabase } = require('./db');

const sampleProducts = [
  {
    name: 'Ceramic Coffee Mug',
    price: 16.5,
    shortDesc: '12oz matte stoneware mug, microwave and dishwasher safe.',
    description:
      'Heavy enough to hold heat for a while without burning your hand. Holds 12oz comfortably and fits under most espresso machines and drip brewers.',
    image: '/images/coffee-mug.svg',
    category: 'Kitchen',
    stock: 24,
    featured: true,
    badge: 'Bestseller',
    rating: 4.9,
    reviewCount: 128,
    specs: ['12oz / 355ml capacity', 'Kiln-fired matte stoneware', 'Dishwasher & microwave safe']
  },
  {
    name: 'Canvas Tote Bag',
    price: 22.0,
    shortDesc: 'Thick cotton tote with a small inside pocket for keys.',
    description:
      'Made from 14oz unbleached cotton canvas with reinforced straps. Easily fits a 15-inch laptop, a notebook, and a couple of groceries.',
    image: '/images/tote-bag.svg',
    category: 'Accessories',
    stock: 18,
    featured: true,
    badge: 'Staff Pick',
    rating: 4.8,
    reviewCount: 94,
    specs: ['14oz unbleached cotton canvas', 'Fits 15-inch laptops', 'Interior key & phone pocket']
  },
  {
    name: 'Desk LED Lamp',
    price: 44.99,
    shortDesc: 'Adjustable arm lamp with warm and cool light modes.',
    description:
      'Simple metal desk lamp that plugs in over USB-C (adapter not included). Has 3 brightness levels and tilts wherever you need it for late-night studying.',
    image: '/images/desk-lamp.svg',
    category: 'Desk',
    stock: 12,
    featured: true,
    badge: 'New Arrival',
    rating: 4.9,
    reviewCount: 76,
    specs: ['USB-C powered', '3 brightness levels', '2700K warm to 5000K daylight']
  },
  {
    name: 'Dotted Hardcover Notebook',
    price: 14.0,
    shortDesc: 'A5 size, 160 thick pages that do not bleed through.',
    description:
      'Lays flat when open. Light grey 5mm dot grid on 120gsm off-white paper, plus a ribbon bookmark and back pocket for loose receipts.',
    image: '/images/notebook.svg',
    category: 'Stationery',
    stock: 40,
    featured: false,
    badge: 'Essential',
    rating: 4.7,
    reviewCount: 210,
    specs: ['160 pages, 120gsm paper', '5mm subtle dot grid', 'Lay-flat sewn binding']
  },
  {
    name: 'Stainless Water Bottle',
    price: 24.5,
    shortDesc: '750ml insulated bottle that keeps drinks cold all day.',
    description:
      'Double-wall stainless steel with a leak-proof screw cap. Wide mouth makes it easy to drop ice cubes in or wash out.',
    image: '/images/water-bottle.svg',
    category: 'Everyday',
    stock: 30,
    featured: false,
    rating: 4.8,
    reviewCount: 152,
    specs: ['750ml / 25oz volume', '24h cold, 12h hot insulation', '18/8 food-grade steel']
  },
  {
    name: 'PBT Keycap Set',
    price: 38.0,
    shortDesc: 'Matte dye-sub keycaps for 60%, 65%, and TKL keyboards.',
    description:
      'Textured PBT plastic that does not get shiny after a few months. Comes with 128 keys in off-white and slate grey so it fits standard MX switches.',
    image: '/images/keycaps.svg',
    category: 'Desk',
    stock: 9,
    featured: true,
    badge: 'Limited Stock',
    rating: 4.9,
    reviewCount: 61,
    specs: ['128-key Cherry profile set', '1.5mm thick PBT plastic', 'Compatible with MX stems']
  },
  {
    name: 'Quiet Wireless Mouse',
    price: 29.99,
    shortDesc: 'Low-noise click mouse with 2.4GHz USB dongle.',
    description:
      'Runs on a single AA battery (lasts around 8 months). Soft click switches so you do not annoy everyone in a quiet library.',
    image: '/images/mouse.svg',
    category: 'Desk',
    stock: 15,
    featured: false,
    rating: 4.6,
    reviewCount: 83,
    specs: ['Whisper-quiet switches', '2.4GHz low-latency receiver', '8-month battery life']
  },
  {
    name: 'Wool Felt Desk Mat',
    price: 32.0,
    shortDesc: 'Dark grey felt desk pad, 80cm x 35cm.',
    description:
      'Keeps your keyboard and wrist off a cold desk surface and cuts down typing noise a bit. Lightly stitched edges so it does not fray.',
    image: '/images/desk-mat.svg',
    category: 'Desk',
    stock: 20,
    featured: false,
    badge: 'Desk Upgrade',
    rating: 4.8,
    reviewCount: 109,
    specs: ['80cm x 35cm coverage', '4mm dense merino blend', 'Anti-fray stitched perimeter']
  }
];

async function seedIfEmpty() {
  const products = getDatabase().collection('products');
  if ((await products.countDocuments()) === 0) {
    const now = new Date();
    await products.insertMany(sampleProducts.map((p) => ({ ...p, createdAt: now, updatedAt: now })));
    console.log('Seeded', sampleProducts.length, 'sample products');
  }
}

if (require.main === module) {
  (async () => {
    let exitCode = 0;
    try {
      const database = await connectDatabase();
      const now = new Date();
      await database.collection('products').deleteMany({});
      await database
        .collection('products')
        .insertMany(sampleProducts.map((p) => ({ ...p, createdAt: now, updatedAt: now })));
      console.log('Reset and seeded', sampleProducts.length, 'products.');
    } catch (error) {
      console.error('Product seeding failed:', error.message);
      exitCode = 1;
    }

    try {
      await closeDatabase();
    } catch (error) {
      console.error('MongoDB shutdown failed:', error.message);
      exitCode = 1;
    }

    process.exitCode = exitCode;
  })();
}

module.exports = { sampleProducts, seedIfEmpty };
