const express = require('express');
const mongoose = require('mongoose');
const Order = require('../models/Order');
const Product = require('../models/Product');
const { authRequired } = require('../middleware/auth');

const router = express.Router();

// place an order for the logged in user
router.post('/', authRequired, async (req, res) => {
  try {
    const { items, address } = req.body;

    if (!Array.isArray(items) || items.length === 0) {
      return res.status(400).json({ message: 'Your cart is empty.' });
    }

    const cleanItems = [];
    for (const item of items) {
      const id = item.productId || item._id;
      const qty = Number(item.qty);
      if (!mongoose.Types.ObjectId.isValid(id) || !Number.isInteger(qty) || qty < 1) {
        return res.status(400).json({ message: 'Invalid item in cart.' });
      }
      cleanItems.push({ id, qty });
    }

    // look up real prices from db instead of trusting client totals
    const dbProducts = await Product.find({
      _id: { $in: cleanItems.map((i) => i.id) }
    });
    const byId = new Map(dbProducts.map((p) => [p._id.toString(), p]));

    const orderItems = [];
    let total = 0;

    for (const item of cleanItems) {
      const product = byId.get(item.id);
      if (!product) {
        return res.status(400).json({ message: 'One of the products in your cart no longer exists.' });
      }
      orderItems.push({
        product: product._id,
        name: product.name,
        price: product.price,
        qty: item.qty
      });
      total += product.price * item.qty;
    }

    total = Math.round(total * 100) / 100;

    const order = await Order.create({
      user: req.user.id,
      items: orderItems,
      total,
      address: (address || '').trim()
    });

    res.status(201).json(order);
  } catch (err) {
    console.error('create order err:', err);
    res.status(500).json({ message: 'Could not place order. Try again.' });
  }
});

// get orders for logged in user
router.get('/', authRequired, async (req, res) => {
  try {
    const orders = await Order.find({ user: req.user.id }).sort({ createdAt: -1 });
    res.json(orders);
  } catch (err) {
    console.error('get orders err:', err);
    res.status(500).json({ message: 'Failed to load orders.' });
  }
});

module.exports = router;
