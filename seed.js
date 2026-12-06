require('dotenv').config();
const mongoose = require('mongoose');
const Product = require('./models/Product');

const sampleProducts = [
  {
    name: 'Ceramic Coffee Mug',
    price: 16.5,
    shortDesc: '12oz matte stoneware mug, microwave and dishwasher safe.',
    description:
      'Heavy enough to hold heat for a while without burning your hand. Holds 12oz comfortably and fits under most espresso machines and drip brewers.',
    image: '/images/coffee-mug.svg',
    category: 'Kitchen',
    stock: 24
  },
  {
    name: 'Canvas Tote Bag',
    price: 22.0,
    shortDesc: 'Thick cotton tote with a small inside pocket for keys.',
    description:
      'Made from 14oz unbleached cotton canvas with reinforced straps. Easily fits a 15-inch laptop, a notebook, and a couple of groceries.',
    image: '/images/tote-bag.svg',
    category: 'Accessories',
    stock: 18
  },
  {
    name: 'Desk LED Lamp',
    price: 44.99,
    shortDesc: 'Adjustable arm lamp with warm and cool light modes.',
    description:
      'Simple metal desk lamp that plugs in over USB-C (adapter not included). Has 3 brightness levels and tilts wherever you need it for late-night studying.',
    image: '/images/desk-lamp.svg',
    category: 'Desk',
    stock: 12
  },
  {
    name: 'Dotted Hardcover Notebook',
    price: 14.0,
    shortDesc: 'A5 size, 160 thick pages that do not bleed through.',
    description:
      'Lays flat when open. Light grey 5mm dot grid on 120gsm off-white paper, plus a ribbon bookmark and back pocket for loose receipts.',
    image: '/images/notebook.svg',
    category: 'Stationery',
    stock: 40
  },
  {
    name: 'Stainless Water Bottle',
    price: 24.5,
    shortDesc: '750ml insulated bottle that keeps drinks cold all day.',
    description:
      'Double-wall stainless steel with a leak-proof screw cap. Wide mouth makes it easy to drop ice cubes in or wash out.',
    image: '/images/water-bottle.svg',
    category: 'Everyday',
    stock: 30
  },
  {
    name: 'PBT Keycap Set',
    price: 38.0,
    shortDesc: 'Matte dye-sub keycaps for 60%, 65%, and TKL keyboards.',
    description:
      'Textured PBT plastic that does not get shiny after a few months. Comes with 128 keys in off-white and slate grey so it fits standard MX switches.',
    image: '/images/keycaps.svg',
    category: 'Desk',
    stock: 9
  },
  {
    name: 'Quiet Wireless Mouse',
    price: 29.99,
    shortDesc: 'Low-noise click mouse with 2.4GHz USB dongle.',
    description:
      'Runs on a single AA battery (lasts around 8 months). Soft click switches so you do not annoy everyone in a quiet library.',
    image: '/images/mouse.svg',
    category: 'Desk',
    stock: 15
  },
  {
    name: 'Wool Felt Desk Mat',
    price: 32.0,
    shortDesc: 'Dark grey felt desk pad, 80cm x 35cm.',
    description:
      'Keeps your keyboard and wrist off a cold desk surface and cuts down typing noise a bit. Lightly stitched edges so it does not fray.',
    image: '/images/desk-mat.svg',
    category: 'Desk',
    stock: 20
  }
];

async function seedIfEmpty() {
  const count = await Product.countDocuments();
  if (count === 0) {
    await Product.insertMany(sampleProducts);
    console.log('Seeded', sampleProducts.length, 'sample products');
  }
}

// run directly with `npm run seed`
if (require.main === module) {
  const uri = process.env.MONGO_URI;
  if (!uri) {
    console.error('Missing MONGO_URI in .env');
    process.exit(1);
  }
  mongoose
    .connect(uri)
    .then(async () => {
      await Product.deleteMany({});
      await Product.insertMany(sampleProducts);
      console.log('Reset and seeded', sampleProducts.length, 'products.');
      process.exit(0);
    })
    .catch((err) => {
      console.error(err);
      process.exit(1);
    });
}

module.exports = { sampleProducts, seedIfEmpty };
