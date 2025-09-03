const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const userSchema = new mongoose.Schema({
  username: {
    type: String,
    required: true,
    unique: true,
    trim: true,
    minlength: 3,
    maxlength: 30
  },
  email: {
    type: String,
    required: true,
    unique: true,
    trim: true,
    lowercase: true
  },
  password: {
    type: String,
    required: true,
    minlength: 6
  },
  preferences: {
    budget: {
      type: Number,
      default: 1000
    },
    usage: {
      type: String,
      enum: ['gaming', 'workstation', 'general', 'creative'],
      default: 'general'
    },
    preferredVendors: [String]
  },
  trackedComponents: [{
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Component'
  }],
  priceAlerts: [{
    component: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Component'
    },
    targetPrice: Number,
    isActive: {
      type: Boolean,
      default: true
    }
  }]
}, {
  timestamps: true
});

userSchema.pre('save', async function(next) {
  if (!this.isModified('password')) return next();
  this.password = await bcrypt.hash(this.password, 12);
  next();
});

userSchema.methods.correctPassword = async function(candidatePassword, userPassword) {
  return await bcrypt.compare(candidatePassword, userPassword);
};

module.exports = mongoose.model('User', userSchema);