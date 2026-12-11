const crypto = require('crypto');
const express = require('express');
const { ObjectId } = require('mongodb');
const { getDatabase } = require('../db');
const { authRequired } = require('../middleware/auth');
const { parsePagination, sendError } = require('../utils/apiResponse');

const router = express.Router();

function hashPayload(body) {
  return crypto.createHash('sha256').update(JSON.stringify(body || {})).digest('hex');
}

// Place an order for the logged-in user (supports optional Idempotency-Key)
router.post('/', authRequired, async (req, res) => {
  const db = getDatabase();
  const idempotencyKeyHeader = req.headers['idempotency-key'];
  const idempotencyKey =
    typeof idempotencyKeyHeader === 'string' && idempotencyKeyHeader.trim()
      ? idempotencyKeyHeader.trim()
      : null;

  const requestHash = hashPayload(req.body);
  let claimedKey = false;

  try {
    if (idempotencyKey) {
      const keysCollection = db.collection('idempotency_keys');
      try {
        await keysCollection.insertOne({
          userId: req.user.id,
          key: idempotencyKey,
          state: 'in_progress',
          requestHash,
          createdAt: new Date()
        });
        claimedKey = true;
      } catch (err) {
        if (err.code === 11000) {
          const existing = await keysCollection.findOne({
            userId: req.user.id,
            key: idempotencyKey
          });
          if (!existing) {
            return sendError(res, 409, 'ORDER_CONFLICT', 'Order submission conflict. Please retry.');
          }
          if (existing.requestHash !== requestHash) {
            return sendError(
              res,
              422,
              'IDEMPOTENCY_KEY_REUSED',
              'Idempotency key reused with a different order payload.'
            );
          }
          if (existing.state === 'in_progress') {
            return sendError(
              res,
              409,
              'ORDER_IN_PROGRESS',
              'This order is already being processed. Please wait a moment.'
            );
          }
          return res.status(201).json(existing.response);
        }
        throw err;
      }
    }

    const { items, address, note } = req.body || {};

    if (!Array.isArray(items) || items.length === 0) {
      if (claimedKey) {
        await db.collection('idempotency_keys').deleteOne({ userId: req.user.id, key: idempotencyKey });
      }
      return sendError(res, 422, 'EMPTY_CART', 'Your cart is empty.');
    }

    const cleanItems = [];
    const lookupIds = [];
    for (const item of items) {
      const rawId = item?.productId ?? item?._id;
      const id = typeof rawId === 'string' ? rawId.trim() : '';
      const qty = Number(item?.qty);
      if (!id || !Number.isInteger(qty) || qty < 1) {
        if (claimedKey) {
          await db.collection('idempotency_keys').deleteOne({ userId: req.user.id, key: idempotencyKey });
        }
        return sendError(res, 422, 'INVALID_CART_ITEM', 'Invalid item in cart.');
      }
      cleanItems.push({ id, qty });
      lookupIds.push(id);
      if (/^[a-fA-F0-9]{24}$/.test(id)) {
        lookupIds.push(new ObjectId(id));
      }
    }

    const productsCollection = db.collection('products');
    const dbProducts = await productsCollection
      .find({ _id: { $in: lookupIds } })
      .toArray();
    const byId = new Map(dbProducts.map((p) => [String(p._id), p]));

    const orderItems = [];
    let total = 0;

    const missingProductIds = [];
    for (const item of cleanItems) {
      if (!byId.get(item.id) && !byId.get(item.id.toLowerCase())) {
        missingProductIds.push(item.id);
      }
    }
    if (missingProductIds.length > 0) {
      if (claimedKey) {
        await db.collection('idempotency_keys').deleteOne({ userId: req.user.id, key: idempotencyKey });
      }
      return sendError(
        res,
        400,
        'PRODUCT_MISSING',
        'One of the products in your cart no longer exists.',
        { missingProductIds }
      );
    }

    for (const item of cleanItems) {
      const product = byId.get(item.id) || byId.get(item.id.toLowerCase());
      if (typeof product.stock === 'number' && product.stock < item.qty) {
        if (claimedKey) {
          await db.collection('idempotency_keys').deleteOne({ userId: req.user.id, key: idempotencyKey });
        }
        return sendError(
          res,
          409,
          'INSUFFICIENT_STOCK',
          `Only ${product.stock} left in stock for ${product.name}.`
        );
      }

      item.dbId = product._id;
      orderItems.push({
        product: product._id,
        name: product.name || product.title || 'Product',
        price: product.price,
        image:
          product.image ||
          product.thumbnail ||
          (Array.isArray(product.images) && product.images[0]) ||
          '/images/coffee-mug.svg',
        qty: item.qty
      });
      total += product.price * item.qty;
    }

    // Atomically reserve stock with rollback on failure
    const decremented = [];
    for (const item of cleanItems) {
      const updateResult = await productsCollection.updateOne(
        { _id: item.dbId, $or: [{ stock: { $gte: item.qty } }, { stock: { $exists: false } }] },
        { $inc: { stock: -item.qty }, $set: { updatedAt: new Date() } }
      );
      if (updateResult.modifiedCount === 0) {
        for (const rollback of decremented) {
          await productsCollection.updateOne(
            { _id: rollback.dbId },
            { $inc: { stock: rollback.qty } }
          );
        }
        if (claimedKey) {
          await db.collection('idempotency_keys').deleteOne({ userId: req.user.id, key: idempotencyKey });
        }
        const failedProduct = byId.get(item.id) || byId.get(item.id.toLowerCase());
        return sendError(
          res,
          409,
          'INSUFFICIENT_STOCK',
          `Insufficient stock for ${failedProduct?.name || 'an item'}.`
        );
      }
      decremented.push(item);
    }

    total = Math.round(total * 100) / 100;

    const order = {
      user: new ObjectId(req.user.id),
      items: orderItems,
      total,
      address: typeof address === 'string' ? address.trim() : '',
      note: typeof note === 'string' ? note.trim() : '',
      status: 'placed',
      createdAt: new Date(),
      updatedAt: new Date()
    };

    const { insertedId } = await db.collection('orders').insertOne(order);
    order._id = insertedId;

    if (claimedKey) {
      await db.collection('idempotency_keys').updateOne(
        { userId: req.user.id, key: idempotencyKey },
        { $set: { state: 'succeeded', response: order, updatedAt: new Date() } }
      );
    }

    return res.status(201).json(order);
  } catch (err) {
    if (claimedKey) {
      await db
        .collection('idempotency_keys')
        .deleteOne({ userId: req.user.id, key: idempotencyKey })
        .catch(() => {});
    }
    console.error('create order err:', err);
    return sendError(res, 500, 'ORDER_CREATE_FAILED', 'Could not place order. Try again.');
  }
});

// Get orders for logged-in user
router.get('/', authRequired, async (req, res) => {
  try {
    if (!ObjectId.isValid(req.user.id)) {
      return sendError(res, 401, 'INVALID_USER', 'Invalid user session.');
    }

    const filter = { user: new ObjectId(req.user.id) };
    const statusFilter = (req.query.status || '').trim().toLowerCase();
    if (statusFilter && statusFilter !== 'all') {
      filter.status = statusFilter;
    }

    const collection = getDatabase().collection('orders');
    const { hasPagination, page, pageSize } = parsePagination(req.query, 10, 50);

    if (hasPagination) {
      const totalItems = await collection.countDocuments(filter);
      const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
      const data = await collection
        .find(filter)
        .sort({ createdAt: -1 })
        .skip((page - 1) * pageSize)
        .limit(pageSize)
        .toArray();

      return res.json({
        data,
        pagination: {
          page,
          pageSize,
          totalItems,
          totalPages
        }
      });
    }

    const orders = await collection.find(filter).sort({ createdAt: -1 }).toArray();
    return res.json(orders);
  } catch (err) {
    console.error('get orders err:', err);
    return sendError(res, 500, 'ORDERS_LOAD_FAILED', 'Failed to load orders.');
  }
});

// Get single order 
router.get('/:id', authRequired, async (req, res) => {
  try {
    if (!ObjectId.isValid(req.params.id) || !ObjectId.isValid(req.user.id)) {
      return sendError(res, 404, 'ORDER_NOT_FOUND', 'Order not found.');
    }
    const order = await getDatabase().collection('orders').findOne({
      _id: new ObjectId(req.params.id),
      user: new ObjectId(req.user.id)
    });
    if (!order) {
      return sendError(res, 404, 'ORDER_NOT_FOUND', 'Order not found.');
    }
    return res.json(order);
  } catch (err) {
    console.error('get order err:', err);
    return sendError(res, 500, 'ORDER_LOAD_FAILED', 'Failed to load order.');
  }
});

// Cancel a placed order and restore stock
router.patch('/:id/cancel', authRequired, async (req, res) => {
  try {
    if (!ObjectId.isValid(req.params.id) || !ObjectId.isValid(req.user.id)) {
      return sendError(res, 404, 'ORDER_NOT_FOUND', 'Order not found.');
    }

    const db = getDatabase();
    const ordersCollection = db.collection('orders');
    const order = await ordersCollection.findOne({
      _id: new ObjectId(req.params.id),
      user: new ObjectId(req.user.id)
    });

    if (!order) {
      return sendError(res, 404, 'ORDER_NOT_FOUND', 'Order not found.');
    }
    if (order.status !== 'placed') {
      return sendError(
        res,
        409,
        'ORDER_NOT_CANCELLABLE',
        `Order cannot be cancelled while status is "${order.status}".`
      );
    }

    const updatedAt = new Date();
    const result = await ordersCollection.findOneAndUpdate(
      { _id: order._id, user: order.user, status: 'placed' },
      { $set: { status: 'cancelled', updatedAt } },
      { returnDocument: 'after' }
    );

    const updatedOrder = result?.value || result;
    if (!updatedOrder) {
      return sendError(res, 409, 'ORDER_NOT_CANCELLABLE', 'Order was already updated.');
    }

    // Restore product stock
    const productsCollection = db.collection('products');
    for (const item of order.items || []) {
      if (item.product && Number.isInteger(item.qty)) {
        await productsCollection.updateOne(
          { _id: item.product },
          { $inc: { stock: item.qty }, $set: { updatedAt } }
        );
      }
    }

    return res.json(updatedOrder);
  } catch (err) {
    console.error('cancel order err:', err);
    return sendError(res, 500, 'ORDER_CANCEL_FAILED', 'Could not cancel order.');
  }
});

module.exports = router;
