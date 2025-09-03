const express = require('express');
const axios = require('axios');
const Component = require('../models/Component');
const { protect } = require('../middleware/auth');

const router = express.Router();

// AI-powered recommendations
router.post('/recommendations', protect, async (req, res) => {
  try {
    const { budget, purpose, currentSelection } = req.body;
    
    // For a real implementation, you would use an external LLM API
    // This is a simplified version that uses rule-based recommendations
    
    let query = {};
    let recommendations = {};
    
    // Rule-based recommendations based on purpose and budget
    const budgetAllocation = {
      gaming: { cpu: 0.2, gpu: 0.4, ram: 0.1, storage: 0.1, motherboard: 0.1, psu: 0.05, case: 0.05 },
      workstation: { cpu: 0.3, gpu: 0.3, ram: 0.15, storage: 0.15, motherboard: 0.05, psu: 0.03, case: 0.02 },
      general: { cpu: 0.25, gpu: 0.2, ram: 0.15, storage: 0.2, motherboard: 0.1, psu: 0.05, case: 0.05 },
      creative: { cpu: 0.25, gpu: 0.35, ram: 0.15, storage: 0.15, motherboard: 0.05, psu: 0.03, case: 0.02 }
    };
    
    const allocation = budgetAllocation[purpose || 'general'];
    
    // Get recommendations for each component category
    for (const [category, percentage] of Object.entries(allocation)) {
      const categoryBudget = budget * percentage;
      
      const components = await Component.find({
        category,
        currentPrice: { $lte: categoryBudget * 1.2, $gte: categoryBudget * 0.8 }
      })
      .sort({ popularity: -1, currentPrice: 1 })
      .limit(5);
      
      recommendations[category] = components;
    }
    
    res.json(recommendations);
  } catch (error) {
    console.error('AI recommendation error:', error);
    res.status(500).json({ message: error.message });
  }
});

// Chat with AI for build advice
router.post('/chat', protect, async (req, res) => {
  try {
    const { message, context } = req.body;
    
    // In a real implementation, this would call an external LLM API
    // For this example, we'll use a simple rule-based response system
    
    const responses = {
      'budget': 'For a good gaming PC, I recommend allocating about 40% of your budget to the GPU, 20% to the CPU, and distributing the rest among other components.',
      'compatibility': 'When building a PC, ensure your CPU is compatible with your motherboard socket, your RAM is compatible with your motherboard, and your PSU has enough wattage for all components.',
      'gaming': 'For gaming, focus on getting the best GPU you can afford within your budget, followed by a capable CPU with good single-core performance.',
      'brand': 'Popular and reliable brands include AMD and Intel for CPUs, NVIDIA and AMD for GPUs, ASUS and MSI for motherboards, and Corsair and Seasonic for PSUs.'
    };
    
    let aiResponse = "I can help you with PC building advice. Ask me about budget allocation, compatibility, or component recommendations.";
    
    for (const [keyword, response] of Object.entries(responses)) {
      if (message.toLowerCase().includes(keyword)) {
        aiResponse = response;
        break;
      }
    }
    
    res.json({ response: aiResponse });
  } catch (error) {
    console.error('AI chat error:', error);
    res.status(500).json({ message: error.message });
  }
});

module.exports = router;