const { verifyPurchase } = require('../services/supabaseClient');

// Verify purchase and add credits
async function verifyPurchaseHandler(req, res, next) {
  try {
    const { transactionId, productId, userId } = req.body;

    // Validate required fields
    if (!transactionId || !productId || !userId) {
      return res.status(400).json({
        success: false,
        message: 'Missing required fields: transactionId, productId, userId'
      });
    }

    // Verify purchase and add credits
    const result = await verifyPurchase(transactionId, productId, userId);

    res.json({
      success: true,
      data: result
    });

  } catch (error) {
    console.error('Purchase verification error:', error);
    
    // Handle specific error cases
    if (error.message === 'Product not found') {
      return res.status(404).json({
        success: false,
        message: 'Product not found'
      });
    }

    if (error.message === 'Invalid transaction') {
      return res.status(400).json({
        success: false,
        message: 'Invalid transaction'
      });
    }

    if (error.message === 'Transaction already processed') {
      return res.status(409).json({
        success: false,
        message: 'Transaction already processed'
      });
    }

    res.status(500).json({
      success: false,
      message: 'Purchase verification failed',
      error: error.message
    });
  }
}

module.exports = {
  verifyPurchaseHandler
};
