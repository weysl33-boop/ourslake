const { Router } = require('express');
const publicSettingsController = require('../controllers/publicSettingsController');

const router = Router();

/**
 * @openapi
 * /api/settings:
 *   get:
 *     summary: Get all settings as key-value pairs
 *     tags: [Settings]
 *     responses:
 *       200:
 *         description: All settings retrieved successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 data:
 *                   type: object
 *                   additionalProperties:
 *                     type: string
 *                   example:
 *                     privacy_policy: "<h1>Privacy Policy</h1><p>Our privacy policy content...</p>"
 *                     terms_of_usage: "<h1>Terms of Usage</h1><p>Our terms content...</p>"
 *       500:
 *         description: Database error
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 error:
 *                   type: string
 *                 details:
 *                   type: string
 */
router.get('/', publicSettingsController.getAllSettingsHandler);

/**
 * @openapi
 * /api/settings/{key}:
 *   get:
 *     summary: Get a specific setting by key
 *     tags: [Settings]
 *     parameters:
 *       - in: path
 *         name: key
 *         required: true
 *         schema:
 *           type: string
 *         description: The setting key
 *         example: privacy_policy
 *     responses:
 *       200:
 *         description: Setting retrieved successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 data:
 *                   type: object
 *                   additionalProperties:
 *                     type: string
 *                   example:
 *                     privacy_policy: "<h1>Privacy Policy</h1><p>Our privacy policy content...</p>"
 *       404:
 *         description: Setting not found
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 error:
 *                   type: string
 *                 message:
 *                   type: string
 *       500:
 *         description: Database error
 */
router.get('/:key', publicSettingsController.getSettingHandler);

module.exports = router;
