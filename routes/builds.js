const express = require('express');
const Build = require('../models/Build');
const Component = require('../models/Component');
const { protect } = require('../middleware/auth');

const router = express.Router();

// Get all builds for authenticated user
router.get('/', protect, async (req, res) => {
  try {
    const builds = await Build.find({ user: req.user._id })
      .populate('components.cpu')
      .populate('components.gpu')
      .populate('components.motherboard')
      .populate('components.ram')
      .populate('components.storage')
      .populate('components.psu')
      .populate('components.case')
      .populate('components.cooler')
      .sort({ createdAt: -1 });

    res.json(builds);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Get public builds
router.get('/public', async (req, res) => {
  try {
    const { page = 1, limit = 10 } = req.query;
    
    const builds = await Build.find({ isPublic: true })
      .populate('components.cpu')
      .populate('components.gpu')
      .populate('components.motherboard')
      .populate('components.ram')
      .populate('components.storage')
      .populate('components.psu')
      .populate('components.case')
      .populate('components.cooler')
      .populate('user', 'username')
      .sort({ likes: -1, createdAt: -1 })
      .limit(limit * 1)
      .skip((page - 1) * limit);

    const total = await Build.countDocuments({ isPublic: true });

    res.json({
      builds,
      totalPages: Math.ceil(total / limit),
      currentPage: page,
      total
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Get single build
router.get('/:id', async (req, res) => {
  try {
    const build = await Build.findById(req.params.id)
      .populate('components.cpu')
      .populate('components.gpu')
      .populate('components.motherboard')
      .populate('components.ram')
      .populate('components.storage')
      .populate('components.psu')
      .populate('components.case')
      .populate('components.cooler')
      .populate('user', 'username');

    if (!build) {
      return res.status(404).json({ message: 'Build not found' });
    }

    if (!build.isPublic && (!req.user || build.user._id.toString() !== req.user._id.toString())) {
      return res.status(403).json({ message: 'Not authorized to view this build' });
    }

    res.json(build);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Create new build
router.post('/', protect, async (req, res) => {
  try {
    const { name, description, components, budget, purpose, isPublic } = req.body;

    const build = new Build({
      name,
      description,
      user: req.user._id,
      components,
      budget,
      purpose,
      isPublic
    });

    // Check compatibility
    await checkCompatibility(build);
    
    const savedBuild = await build.save();
    await savedBuild.populate([
      { path: 'components.cpu' },
      { path: 'components.gpu' },
      { path: 'components.motherboard' },
      { path: 'components.ram' },
      { path: 'components.storage' },
      { path: 'components.psu' },
      { path: 'components.case' },
      { path: 'components.cooler' }
    ]);

    res.status(201).json(savedBuild);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Update build
router.put('/:id', protect, async (req, res) => {
  try {
    const build = await Build.findById(req.params.id);

    if (!build) {
      return res.status(404).json({ message: 'Build not found' });
    }

    if (build.user.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: 'Not authorized to update this build' });
    }

    const { name, description, components, budget, purpose, isPublic } = req.body;

    if (name) build.name = name;
    if (description) build.description = description;
    if (components) build.components = components;
    if (budget) build.budget = budget;
    if (purpose) build.purpose = purpose;
    if (isPublic !== undefined) build.isPublic = isPublic;

    // Check compatibility
    await checkCompatibility(build);
    
    const updatedBuild = await build.save();
    await updatedBuild.populate([
      { path: 'components.cpu' },
      { path: 'components.gpu' },
      { path: 'components.motherboard' },
      { path: 'components.ram' },
      { path: 'components.storage' },
      { path: 'components.psu' },
      { path: 'components.case' },
      { path: 'components.cooler' }
    ]);

    res.json(updatedBuild);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Delete build
router.delete('/:id', protect, async (req, res) => {
  try {
    const build = await Build.findById(req.params.id);

    if (!build) {
      return res.status(404).json({ message: 'Build not found' });
    }

    if (build.user.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: 'Not authorized to delete this build' });
    }

    await Build.findByIdAndDelete(req.params.id);
    res.json({ message: 'Build deleted successfully' });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Like/unlike build
router.post('/:id/like', protect, async (req, res) => {
  try {
    const build = await Build.findById(req.params.id);

    if (!build) {
      return res.status(404).json({ message: 'Build not found' });
    }

    const likeIndex = build.likes.indexOf(req.user._id);

    if (likeIndex === -1) {
      build.likes.push(req.user._id);
    } else {
      build.likes.splice(likeIndex, 1);
    }

    await build.save();
    res.json({ likes: build.likes.length, liked: likeIndex === -1 });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Check compatibility function
async function checkCompatibility(build) {
  const issues = [];
  
  // Basic compatibility checks
  if (build.components.cpu && build.components.motherboard) {
    const cpu = await Component.findById(build.components.cpu);
    const motherboard = await Component.findById(build.components.motherboard);
    
    if (cpu && motherboard) {
      if (cpu.specifications.socket !== motherboard.specifications.socket) {
        issues.push(`CPU socket (${cpu.specifications.socket}) doesn't match motherboard socket (${motherboard.specifications.socket})`);
      }
    }
  }

  if (build.components.ram && build.components.motherboard) {
    const ram = await Component.findById(build.components.ram);
    const motherboard = await Component.findById(build.components.motherboard);
    
    if (ram && motherboard) {
      if (ram.specifications.type !== motherboard.specifications.memoryType) {
        issues.push(`RAM type (${ram.specifications.type}) doesn't match motherboard supported memory (${motherboard.specifications.memoryType})`);
      }
      
      if (ram.specifications.speed > motherboard.specifications.maxMemorySpeed) {
        issues.push(`RAM speed (${ram.specifications.speed}MHz) exceeds motherboard maximum supported speed (${motherboard.specifications.maxMemorySpeed}MHz)`);
      }
    }
  }

  if (build.components.psu) {
    const psu = await Component.findById(build.components.psu);
    let totalPower = 0;
    
    // Calculate approximate power requirements
    for (const componentType of ['cpu', 'gpu', 'motherboard', 'ram', 'storage', 'cooler']) {
      if (build.components[componentType]) {
        const component = await Component.findById(build.components[componentType]);
        if (component && component.specifications.powerDraw) {
          totalPower += component.specifications.powerDraw;
        }
      }
    }
    
    // Add overhead
    totalPower = totalPower * 1.2;
    
    if (psu && psu.specifications.wattage < totalPower) {
      issues.push(`PSU wattage (${psu.specifications.wattage}W) may be insufficient for estimated power needs (${Math.round(totalPower)}W)`);
    }
  }

  build.compatibilityCheck = issues.length === 0;
  build.compatibilityIssues = issues;
}

module.exports = router;