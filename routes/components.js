const express = require('express');
const Component = require('../models/Component');
const { protect } = require('../middleware/auth');

const router = express.Router();

// Get all components with filtering
router.get('/', async (req, res) => {
  try {
    const { category, brand, minPrice, maxPrice, sortBy, limit = 20, page = 1 } = req.query;
    
    let query = {};
    
    if (category) query.category = category;
    if (brand) query.brand = new RegExp(brand, 'i');
    if (minPrice || maxPrice) {
      query.currentPrice = {};
      if (minPrice) query.currentPrice.$gte = Number(minPrice);
      if (maxPrice) query.currentPrice.$lte = Number(maxPrice);
    }
    
    let sortOptions = {};
    if (sortBy) {
      switch(sortBy) {
        case 'price_asc':
          sortOptions = { currentPrice: 1 };
          break;
        case 'price_desc':
          sortOptions = { currentPrice: -1 };
          break;
        case 'popularity':
          sortOptions = { popularity: -1 };
          break;
        case 'newest':
          sortOptions = { createdAt: -1 };
          break;
        default:
          sortOptions = { createdAt: -1 };
      }
    }
    
    const components = await Component.find(query)
      .sort(sortOptions)
      .limit(limit * 1)
      .skip((page - 1) * limit);
    
    const total = await Component.countDocuments(query);
    
    res.json({
      components,
      totalPages: Math.ceil(total / limit),
      currentPage: page,
      total
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Search components
router.get('/search', async (req, res) => {
  try {
    const { q, category } = req.query;
    
    let query = { $text: { $search: q } };
    if (category) query.category = category;
    
    const components = await Component.find(query, { score: { $meta: 'textScore' } })
      .sort({ score: { $meta: 'textScore' } })
      .limit(20);
    
    res.json(components);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Get single component
router.get('/:id', async (req, res) => {
  try {
    const component = await Component.findById(req.params.id);
    
    if (!component) {
      return res.status(404).json({ message: 'Component not found' });
    }
    
    // Increment popularity
    component.popularity += 1;
    await component.save();
    
    res.json(component);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Track component (protected)
router.post('/:id/track', protect, async (req, res) => {
  try {
    const user = req.user;
    const componentId = req.params.id;
    
    if (user.trackedComponents.includes(componentId)) {
      return res.status(400).json({ message: 'Component already tracked' });
    }
    
    user.trackedComponents.push(componentId);
    await user.save();
    
    res.json({ message: 'Component added to tracked list' });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Add price alert (protected)
router.post('/:id/alert', protect, async (req, res) => {
  try {
    const { targetPrice } = req.body;
    const user = req.user;
    const componentId = req.params.id;
    
    const existingAlert = user.priceAlerts.find(
      alert => alert.component.toString() === componentId && alert.isActive
    );
    
    if (existingAlert) {
      return res.status(400).json({ message: 'Price alert already exists for this component' });
    }
    
    user.priceAlerts.push({
      component: componentId,
      targetPrice
    });
    
    await user.save();
    
    res.json({ message: 'Price alert created successfully' });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

module.exports = router;