const axios = require('axios');
const cheerio = require('cheerio');
const cron = require('node-cron');
const Component = require('../models/Component');

// List of supported vendors and their scraping configurations
const VENDORS = {
  amazon: {
    name: 'Amazon',
    baseUrl: 'https://www.amazon.com',
    searchUrl: (product) => `https://www.amazon.com/s?k=${encodeURIComponent(product)}`,
    selectors: {
      product: '[data-component-type="s-search-result"]',
      name: 'h2 a span',
      price: '.a-price-whole',
      decimal: '.a-price-fraction',
      currency: '.a-price-symbol',
      link: 'h2 a',
      image: '.s-image',
      inStock: '.a-icon-small .a-icon-alt' // Looks for "In Stock" text
    },
    process: ($, element) => {
      const name = $(element).find(VENDORS.amazon.selectors.name).text().trim();
      const priceWhole = $(element).find(VENDORS.amazon.selectors.price).text().trim();
      const priceDecimal = $(element).find(VENDORS.amazon.selectors.decimal).text().trim();
      const currency = $(element).find(VENDORS.amazon.selectors.currency).text().trim();
      const link = VENDORS.amazon.baseUrl + $(element).find(VENDORS.amazon.selectors.link).attr('href');
      const image = $(element).find(VENDORS.amazon.selectors.image).attr('src');
      const stockText = $(element).find(VENDORS.amazon.selectors.inStock).text().trim();
      
      const price = parseFloat(`${priceWhole}.${priceDecimal}`.replace(/[^\d.]/g, ''));
      const inStock = stockText.includes('In Stock') || !stockText.includes('Out of Stock');
      
      return { name, price, currency, link, image, inStock, vendor: 'Amazon' };
    }
  },
  newegg: {
    name: 'Newegg',
    baseUrl: 'https://www.newegg.com',
    searchUrl: (product) => `https://www.newegg.com/p/pl?d=${encodeURIComponent(product)}`,
    selectors: {
      product: '.item-cell',
      name: '.item-title',
      price: '.price-current',
      link: '.item-title',
      image: '.item-img',
      inStock: '.item-promo' // Looks for out of stock promos
    },
    process: ($, element) => {
      const name = $(element).find(VENDORS.newegg.selectors.name).text().trim();
      const priceText = $(element).find(VENDORS.newegg.selectors.price).text().trim();
      const link = $(element).find(VENDORS.newegg.selectors.link).attr('href');
      const image = $(element).find(VENDORS.newegg.selectors.image).attr('src');
      const promoText = $(element).find(VENDORS.newegg.selectors.inStock).text().trim();
      
      const priceMatch = priceText.match(/\$([\d,]+\.\d{2})/);
      const price = priceMatch ? parseFloat(priceMatch[1].replace(',', '')) : null;
      const inStock = !promoText.includes('OUT OF STOCK');
      
      return { name, price, currency: 'USD', link, image, inStock, vendor: 'Newegg' };
    }
  }
  // Additional vendors can be added here
};

// Scrape prices for a specific component
const scrapePrices = async (componentName, category, brand) => {
  const results = [];
  
  for (const [vendorKey, vendorConfig] of Object.entries(VENDORS)) {
    try {
      console.log(`Scraping ${vendorConfig.name} for ${componentName}...`);
      
      const searchQuery = `${brand} ${componentName} ${category}`;
      const url = vendorConfig.searchUrl(searchQuery);
      
      const response = await axios.get(url, {
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36'
        },
        timeout: 10000
      });
      
      const $ = cheerio.load(response.data);
      const products = $(vendorConfig.selectors.product);
      
      products.each((i, element) => {
        if (i >= 5) return false; // Limit to first 5 results
        
        try {
          const productData = vendorConfig.process($, element);
          
          // Basic validation
          if (productData.name && productData.price && productData.price > 0) {
            // Check if the product matches our component
            const nameMatch = productData.name.toLowerCase().includes(componentName.toLowerCase()) &&
                             productData.name.toLowerCase().includes(brand.toLowerCase());
            
            if (nameMatch) {
              results.push(productData);
            }
          }
        } catch (error) {
          console.error(`Error processing product from ${vendorConfig.name}:`, error);
        }
      });
      
      // Add delay between requests to avoid being blocked
      await new Promise(resolve => setTimeout(resolve, 2000));
      
    } catch (error) {
      console.error(`Error scraping ${vendorConfig.name}:`, error.message);
    }
  }
  
  return results;
};

// Update component prices in database
const updateComponentPrices = async (componentId) => {
  try {
    const component = await Component.findById(componentId);
    if (!component) {
      console.log(`Component ${componentId} not found`);
      return;
    }
    
    const scrapedData = await scrapePrices(
      component.name,
      component.category,
      component.brand
    );
    
    for (const data of scrapedData) {
      component.priceHistory.push({
        price: data.price,
        date: new Date(),
        vendor: data.vendor,
        url: data.link,
        inStock: data.inStock
      });
    }
    
    // Update current price (lowest available price)
    const availablePrices = scrapedData
      .filter(item => item.inStock && item.price > 0)
      .map(item => item.price);
    
    if (availablePrices.length > 0) {
      component.currentPrice = Math.min(...availablePrices);
      
      // Update price statistics
      const prices = component.priceHistory.map(entry => entry.price);
      component.lowestPrice = Math.min(...prices);
      component.highestPrice = Math.max(...prices);
      component.averagePrice = prices.reduce((sum, price) => sum + price, 0) / prices.length;
    }
    
    component.lastUpdated = new Date();
    await component.save();
    
    console.log(`Updated prices for ${component.name} from ${scrapedData.length} sources`);
    
  } catch (error) {
    console.error(`Error updating prices for component ${componentId}:`, error);
  }
};

// Schedule price updates
const schedulePriceUpdates = () => {
  // Run every 6 hours
  cron.schedule('0 */6 * * *', async () => {
    console.log('Starting scheduled price update...');
    
    try {
      // Get all components, update most popular ones first
      const components = await Component.find().sort({ popularity: -1 }).limit(50);
      
      for (const component of components) {
        await updateComponentPrices(component._id);
        // Add delay between components to avoid being blocked
        await new Promise(resolve => setTimeout(resolve, 5000));
      }
      
      console.log('Scheduled price update completed');
    } catch (error) {
      console.error('Error in scheduled price update:', error);
    }
  });
};

// Manual trigger for price updates
const manualPriceUpdate = async (componentId) => {
  return await updateComponentPrices(componentId);
};

module.exports = {
  scrapePrices,
  updateComponentPrices,
  schedulePriceUpdates,
  manualPriceUpdate
};