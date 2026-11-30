const express = require('express');
const { sequelize, testConnection } = require('./config/db');
require('./models'); // load all models and associations
const routes = require('./routes');
const localizationMiddleware = require('./middleware/localizationMiddleware');
const errorHandler = require('./middleware/errorHandler');
const seedSuperAdmin = require('./seeders/seedSuperAdmin');

const app = express();

// Disable x-powered-by and etag for dynamic APIs
app.disable('x-powered-by');
app.set('etag', false);

// Body parsers
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// Localization Middleware
app.use(localizationMiddleware);

// API Routes
app.use('/api/v1', routes);

// Centralized Error Handler
app.use(errorHandler);

async function initDb() {
  if (!global.__trendlineDbInitPromise) {
    global.__trendlineDbInitPromise = (async () => {
      try {
        await testConnection();

        const [checkRows] = await sequelize.query(`
          SELECT
            to_regclass('public.admin_users') AS admin_users,
            to_regclass('public.categories') AS categories,
            to_regclass('public.products') AS products,
            to_regclass('public.banners') AS banners,
            to_regclass('public.services') AS services,
            to_regclass('public.site_settings') AS site_settings,
            to_regclass('public.cart_items') AS cart_items,
            to_regclass('public.order_returns') AS order_returns,
            to_regclass('public.product_reviews') AS product_reviews
        `);

        const check = checkRows?.[0] || {};
        const missingTables = Object.entries(check)
          .filter(([, reg]) => !reg)
          .map(([name]) => name);

        if (missingTables.length > 0 || process.env.FORCE_DB_SYNC === 'true') {
          console.log(
            `[DB Init] Missing/syncing tables (${missingTables.join(', ') || 'FORCE_DB_SYNC'}). Running sequelize.sync({ alter: true })...`
          );
          await sequelize.sync({ alter: true });
          console.log('[DB Init] All Sequelize tables synchronized successfully.');
        } else {
          await sequelize.sync();
          const { AdminUser } = require('./models');
          await AdminUser.sync({ alter: true });
        }

        await seedSuperAdmin();
      } catch (err) {
        global.__trendlineDbInitPromise = null;
        console.error('Failed to initialize database:', err);
        throw err;
      }
    })();
  }
  return global.__trendlineDbInitPromise;
}

module.exports = { app, initDb };

