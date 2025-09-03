const User = require('../models/User');
const Component = require('../models/Component');
const { sendEmail } = require('./emailService'); // You would need to implement this

// Check price alerts for a specific component
const checkPriceAlerts = async (componentId) => {
  try {
    const component = await Component.findById(componentId);
    if (!component) return;

    // Find all users who have alerts for this component
    const usersWithAlerts = await User.find({
      'priceAlerts.component': componentId,
      'priceAlerts.isActive': true
    }).populate('priceAlerts.component');

    for (const user of usersWithAlerts) {
      const alert = user.priceAlerts.find(
        a => a.component._id.toString() === componentId.toString() && a.isActive
      );

      if (alert && component.currentPrice <= alert.targetPrice) {
        // Price target met, send notification
        await sendPriceAlertNotification(user, component, alert.targetPrice);
        
        // Deactivate alert if it's a one-time alert
        alert.isActive = false;
        await user.save();
      }
    }
  } catch (error) {
    console.error(`Error checking price alerts for component ${componentId}:`, error);
  }
};

// Send price alert notification
const sendPriceAlertNotification = async (user, component, targetPrice) => {
  try {
    const subject = `Price Alert: ${component.name} reached your target price!`;
    const html = `
      <h2>Price Alert Triggered</h2>
      <p>Your tracked component <strong>${component.name}</strong> has reached your target price of <strong>$${targetPrice}</strong>.</p>
      <p>Current price: <strong>$${component.currentPrice}</strong></p>
      <p><a href="${process.env.FRONTEND_URL}/component/${component._id}">View Component</a></p>
    `;

    // Send email (implement your email service)
    await sendEmail(user.email, subject, html);
    
    // Could also implement push notifications here
    
    console.log(`Price alert notification sent to ${user.email} for ${component.name}`);
  } catch (error) {
    console.error(`Error sending price alert to ${user.email}:`, error);
  }
};

// Check all active price alerts
const checkAllPriceAlerts = async () => {
  try {
    console.log('Checking all active price alerts...');
    
    // Get all components with active alerts
    const componentsWithAlerts = await Component.find({
      _id: {
        $in: await User.distinct('priceAlerts.component', {
          'priceAlerts.isActive': true
        })
      }
    });
    
    for (const component of componentsWithAlerts) {
      await checkPriceAlerts(component._id);
    }
    
    console.log('Price alert check completed');
  } catch (error) {
    console.error('Error checking all price alerts:', error);
  }
};

// Schedule price alert checks
const schedulePriceAlertChecks = () => {
  const cron = require('node-cron');
  
  // Run every hour
  cron.schedule('0 * * * *', async () => {
    await checkAllPriceAlerts();
  });
};

module.exports = {
  checkPriceAlerts,
  checkAllPriceAlerts,
  schedulePriceAlertChecks,
  sendPriceAlertNotification
};