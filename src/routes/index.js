const { Router } = require('express');
const { verifySignature } = require('../middleware/signatureAuth');
const generateRoutes = require('./generate');
const detailsRoutes = require('./details');
const callbackRoutes = require('./callbacks');
const usersRoutes = require('./users');
const adminRoutes = require('./admin');
const logsRoutes = require('./logs');
const settingsRoutes = require('./settings');
const purchaseRoutes = require('./purchases');
const contentRoutes = require('./content');
const publicMusicsRoutes = require('./publicMusics');

const router = Router();

// Apply signature authentication to all API routes except admin login and callbacks
router.use((req, res, next) => {
    // Skip signature authentication for admin login endpoint
    if (req.path === '/admin/login' && req.method === 'POST') {
        return next();
    }
    // Skip signature authentication for all callback endpoints
    if (req.path.startsWith('/callbacks/')) {
        return next();
    }
    // Apply signature authentication to all other routes
    return verifySignature(req, res, next);
});

router.use('/generate', generateRoutes);
router.use('/details', detailsRoutes);
router.use('/callbacks', callbackRoutes);
router.use('/users', usersRoutes);
router.use('/admin', adminRoutes);
router.use('/logs', logsRoutes);
router.use('/settings', settingsRoutes);
router.use('/purchases', purchaseRoutes);
router.use('/app-settings', contentRoutes);
router.use('/public-musics', publicMusicsRoutes);

module.exports = router;

