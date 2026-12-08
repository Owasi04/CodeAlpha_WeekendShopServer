const express = require('express');
const { ObjectId } = require('mongodb');
const { getDatabase } = require('../db');
const { escapeRegex, parsePagination, sendError } = require('../utils/apiResponse');

const router = express.Router();

const SORT_MAP = {
  featured: { featured: -1, createdAt: 1, _id: 1 },
  price_asc: { price: 1, _id: 1 },
  price_desc: { price: -1, _id: 1 },
  name_asc: { name: 1, title: 1, _id: 1 },
  newest: { createdAt: -1, _id: -1 }
};

function normalizeProduct(doc) {
  if (!doc) return doc;
  const name = doc.name || doc.title || 'Untitled Product';
  const image =
    doc.image ||
    doc.thumbnail ||
    (Array.isArray(doc.images) && doc.images[0]) ||
    '/images/coffee-mug.svg';
  const description = doc.description || '';
  const shortDesc =
    doc.shortDesc ||
    (description.length > 110 ? `${description.slice(0, 107)}...` : description);
  const reviewCount =
    typeof doc.reviewCount === 'number'
      ? doc.reviewCount
      : Array.isArray(doc.reviews)
        ? doc.reviews.length
        : undefined;

  return {
    ...doc,
    name,
    image,
    shortDesc,
    description,
    ...(reviewCount !== undefined ? { reviewCount } : {})
  };
}

router.get('/categories', async (req, res) => {
  try {
    const categories = await getDatabase()
      .collection('products')
      .aggregate([
        { $match: { category: { $type: 'string', $ne: '' } } },
        { $group: { _id: '$category', count: { $sum: 1 } } },
        { $sort: { _id: 1 } },
        { $project: { _id: 0, name: '$_id', count: 1 } }
      ])
      .toArray();

    res.json({ data: categories });
  } catch (err) {
    console.error('get categories err:', err);
    sendError(res, 500, 'CATEGORIES_LOAD_FAILED', 'Failed to load product categories.');
  }
});

router.get('/', async (req, res) => {
  try {
    const q = (req.query.q || '').trim();
    const category = (req.query.category || '').trim();
    const sortKey = (req.query.sort || 'featured').trim();
    const sortSpec = SORT_MAP[sortKey] || SORT_MAP.featured;
    const { hasPagination, page, pageSize } = parsePagination(req.query);

    const filter = {};
    if (q) {
      const safeRegex = { $regex: escapeRegex(q), $options: 'i' };
      filter.$or = [
        { name: safeRegex },
        { title: safeRegex },
        { shortDesc: safeRegex },
        { description: safeRegex },
        { category: safeRegex },
        { brand: safeRegex }
      ];
    }
    if (category && category.toLowerCase() !== 'all') {
      filter.category = { $regex: `^${escapeRegex(category)}$`, $options: 'i' };
    }

    const collection = getDatabase().collection('products');

    if (hasPagination) {
      const totalItems = await collection.countDocuments(filter);
      const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
      const rawData = await collection
        .find(filter)
        .sort(sortSpec)
        .skip((page - 1) * pageSize)
        .limit(pageSize)
        .toArray();

      return res.json({
        data: rawData.map(normalizeProduct),
        pagination: {
          page,
          pageSize,
          totalItems,
          totalPages
        }
      });
    }

    const products = await collection.find(filter).sort(sortSpec).toArray();
    return res.json(products.map(normalizeProduct));
  } catch (err) {
    console.error('get products err:', err);
    return sendError(res, 500, 'PRODUCTS_LOAD_FAILED', 'Failed to load products.');
  }
});

router.get('/:id', async (req, res) => {
  try {
    if (!ObjectId.isValid(req.params.id)) {
      return sendError(res, 404, 'PRODUCT_NOT_FOUND', 'Product not found.');
    }
    const product = await getDatabase()
      .collection('products')
      .findOne({ _id: new ObjectId(req.params.id) });
    if (!product) {
      return sendError(res, 404, 'PRODUCT_NOT_FOUND', 'Product not found.');
    }
    return res.json(normalizeProduct(product));
  } catch (err) {
    console.error('get product err:', err);
    return sendError(res, 500, 'PRODUCT_LOAD_FAILED', 'Failed to load product.');
  }
});

router.post('/', async (req, res) => {
  try {
    const items = Array.isArray(req.body) ? req.body : [req.body];
    if (!items.length || items.some((item) => !item || typeof item !== 'object')) {
      return sendError(
        res,
        422,
        'VALIDATION_ERROR',
        'Body must be a product object or a non-empty array of products.'
      );
    }

    const now = new Date();
    const docs = [];
    for (const item of items) {
      const rawName = typeof item.name === 'string' ? item.name : item.title;
      const name = typeof rawName === 'string' ? rawName.trim() : '';
      const price = Number(item.price);
      if (!name || Number.isNaN(price) || price < 0) {
        return sendError(
          res,
          422,
          'VALIDATION_ERROR',
          'Each product must include a valid name/title and non-negative price.'
        );
      }
      const image =
        typeof item.image === 'string' && item.image.trim()
          ? item.image.trim()
          : typeof item.thumbnail === 'string' && item.thumbnail.trim()
            ? item.thumbnail.trim()
            : Array.isArray(item.images) && item.images[0]
              ? String(item.images[0]).trim()
              : '/images/coffee-mug.svg';

      docs.push({
        ...item,
        name,
        price: Math.round(price * 100) / 100,
        shortDesc: typeof item.shortDesc === 'string' ? item.shortDesc.trim() : '',
        description: typeof item.description === 'string' ? item.description.trim() : '',
        image,
        category:
          typeof item.category === 'string' && item.category.trim()
            ? item.category.trim()
            : 'Everyday',
        stock:
          Number.isInteger(Number(item.stock)) && Number(item.stock) >= 0
            ? Number(item.stock)
            : 10,
        featured: Boolean(item.featured),
        createdAt: now,
        updatedAt: now
      });
    }

    const result = await getDatabase().collection('products').insertMany(docs);
    return res.status(201).json({ insertedCount: result.insertedCount });
  } catch (error) {
    console.error('create products err:', error);
    return sendError(res, 500, 'PRODUCTS_CREATE_FAILED', 'Failed to create products.');
  }
});

module.exports = router;
