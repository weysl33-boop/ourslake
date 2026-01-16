const express = require('express');
const router = express.Router();
const { verifyPurchaseHandler } = require('../controllers/purchaseController');

/**
 * @swagger
 * /api/purchases/verify:
 *   post:
 *     summary: Verify purchase and add credits
 *     tags: [Purchases]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - transactionId
 *               - productId
 *               - userId
 *             properties:
 *               transactionId:
 *                 type: string
 *                 description: Transaction ID from RevenueCat
 *                 example: "txn_123456789"
 *               productId:
 *                 type: string
 *                 description: Product ID from app settings
 *                 example: "com.yourapp.credits_100"
 *               userId:
 *                 type: string
 *                 description: User ID
 *                 example: "user_123"
 *     responses:
 *       200:
 *         description: Purchase verified successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: true
 *                 data:
 *                   type: object
 *                   properties:
 *                     success:
 *                       type: boolean
 *                       example: true
 *                     creditsAdded:
 *                       type: number
 *                       example: 100
 *                     productName:
 *                       type: string
 *                       example: "100 Credits Pack"
 *                     message:
 *                       type: string
 *                       example: "Credits updated successfully"
 *       400:
 *         description: Bad request - missing fields or invalid transaction
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: false
 *                 message:
 *                   type: string
 *                   example: "Missing required fields"
 *       404:
 *         description: Product not found
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: false
 *                 message:
 *                   type: string
 *                   example: "Product not found"
 *       500:
 *         description: Internal server error
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: false
 *                 message:
 *                   type: string
 *                   example: "Purchase verification failed"
 */
router.post('/verify', verifyPurchaseHandler);

module.exports = router;
