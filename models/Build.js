const mongoose = require('mongoose');

const buildSchema = new mongoose.Schema({
  name: {
    type: String,
    required: true,
    trim: true
  },
  description: String,
  user: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  components: {
    cpu: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Component'
    },
    gpu: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Component'
    },
    motherboard: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Component'
    },
    ram: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Component'
    },
    storage: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Component'
    },
    psu: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Component'
    },
    case: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Component'
    },
    cooler: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Component'
    }
  },
  totalPrice: {
    type: Number,
    default: 0
  },
  budget: Number,
  purpose: {
    type: String,
    enum: ['gaming', 'workstation', 'general', 'creative'],
    default: 'general'
  },
  isPublic: {
    type: Boolean,
    default: false
  },
  likes: [{
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  }],
  compatibilityCheck: {
    type: Boolean,
    default: false
  },
  compatibilityIssues: [String]
}, {
  timestamps: true
});

// Calculate total price before saving
buildSchema.pre('save', function(next) {
  let total = 0;
  for (const key in this.components) {
    if (this.components[key] && this.components[key].currentPrice) {
      total += this.components[key].currentPrice;
    }
  }
  this.totalPrice = total;
  next();
});

module.exports = mongoose.model('Build', buildSchema);