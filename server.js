require('dotenv').config();
const express = require('express');
const cors = require('cors');
const { connectDatabase, closeDatabase } = require('./db');

const productRoutes = require('./routes/products');
const authRoutes = require('./routes/auth');
const orderRoutes = require('./routes/orders');
const contactRoutes = require('./routes/contact');
const { seedIfEmpty } = require('./seed');
const { sendError } = require('./utils/apiResponse');

const app = express();

app.use(cors());
app.use(express.json({ limit: '10mb' }));

app.get('/api/health', (req, res) => {
  res.json({ ok: true, service: 'corner-goods-api', timestamp: new Date().toISOString() });
});

app.use('/api/products', productRoutes);
app.use('/api/auth', authRoutes);
app.use('/api/orders', orderRoutes);
app.use('/api/contact', contactRoutes);

app.use('/api', (req, res) => {
  sendError(res, 404, 'ROUTE_NOT_FOUND', `API endpoint ${req.method} ${req.originalUrl} not found.`);
});

const PORT = process.env.PORT || 5000;

if (require.main === module) {
  connectDatabase()
    .then(async () => {
      console.log('Connected to MongoDB');
      await seedIfEmpty();
      app.listen(PORT, () => {
        console.log(`Server running on port ${PORT}`);
      });
    })
    .catch(async (error) => {
      await closeDatabase();
      console.error('MongoDB startup failed:', error.message);
      process.exitCode = 1;
    });
}

module.exports = app;
