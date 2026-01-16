const { Router } = require('express');
const contentController = require('../controllers/contentController');

const router = Router();

/**
 * @openapi
 * /api/app-settings/privacy-policy:
 *   get:
 *     summary: Get privacy policy content
 *     tags: [Content]
 *     responses:
 *       200:
 *         description: Privacy policy content retrieved successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 content:
 *                   type: string
 *                   description: HTML content of the privacy policy
 *                 updated_at:
 *                   type: string
 *                   format: date-time
 *                   description: Last update timestamp
 *       404:
 *         description: Privacy policy not found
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
 *         description: Internal server error
 */
router.get('/privacy-policy', contentController.getPrivacyPolicy);

/**
 * @openapi
 * /api/app-settings/terms-of-usage:
 *   get:
 *     summary: Get terms of usage content
 *     tags: [Content]
 *     responses:
 *       200:
 *         description: Terms of usage content retrieved successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 content:
 *                   type: string
 *                   description: HTML content of the terms of usage
 *                 updated_at:
 *                   type: string
 *                   format: date-time
 *                   description: Last update timestamp
 *       404:
 *         description: Terms of usage not found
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
 *         description: Internal server error
 */
router.get('/terms-of-usage', contentController.getTermsOfUsage);

module.exports = router;
