const mongoose = require('mongoose');

const priceHistorySchema = new mongoose.Schema({
  price: {
    type: Number,
    required: true
  },
  date: {
    type: Date,
    default: Date.now
  },
  vendor: {
    type: String,
    required: true
  },
  url: String,
  inStock: {
    type: Boolean,
    default: true
  }
});

const componentSchema = new mongoose.Schema({
  name: {
    type: String,
    required: true,
    trim: true
  },
  category: {
    type: String,
    required: true,
    enum: ['CPU', 'GPU', 'Motherboard', 'RAM', 'Storage', 'PSU', 'Case', 'Cooler']
  },
  brand: {
    type: String,
    required: true
  },
  model: {
    type: String,
    required: true
  },
  specifications: {
    type: Map,                  // ✅ dynamic key-value
    of: mongoose.Schema.Types.Mixed
  },
  imageUrl: String,
  currentPrice: {
    type: Number,
    default: 0
  },
  priceHistory: [priceHistorySchema],
  lowestPrice: Number,
  highestPrice: Number,
  averagePrice: Number,
  lastUpdated: {
    type: Date,
    default: Date.now
  },
  popularity: {
    type: Number,
    default: 0
  },
  compatibility: {
    type: Map,                  // dynamic key → array of strings
    of: [String]
  }
}, {
  timestamps: true
});

// Index for better search performance
componentSchema.index({ name: 'text', brand: 'text', model: 'text' });
componentSchema.index({ category: 1, brand: 1 });
componentSchema.index({ currentPrice: 1 });

module.exports = mongoose.model('Component', componentSchema);
