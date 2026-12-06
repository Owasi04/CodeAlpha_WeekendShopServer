const mongoose = require('mongoose');

const productSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    price: { type: Number, required: true, min: 0 },
    shortDesc: { type: String, required: true },
    description: { type: String, required: true },
    image: { type: String, required: true },
    category: { type: String, default: 'General' },
    stock: { type: Number, default: 10, min: 0 }
  },
  { timestamps: true }
);

module.exports = mongoose.model('Product', productSchema);
