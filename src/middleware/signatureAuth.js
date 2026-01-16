const crypto = require('crypto');
const jwt = require('jsonwebtoken');

// Middleware to verify signed requests or admin JWT tokens
function verifySignature(req, res, next) {
    // First, check if this is an admin request with valid JWT token
    const authHeader = req.headers.authorization;
    if (authHeader && authHeader.startsWith('Bearer ')) {
        try {
            const token = authHeader.slice(7);
            const secret = process.env.ADMIN_JWT_SECRET;
            const decoded = jwt.verify(token, secret);
            
            // If it's a valid admin token, allow the request
            if (decoded && decoded.role === 'admin') {
                req.admin = decoded;
                return next();
            }
        } catch (e) {
            // JWT verification failed, continue to signature verification
        }
    }
    
    // If not an admin request, require signature authentication
    const apiKey = req.headers['x-api-key'];
    const signature = req.headers['x-signature'];
    const timestamp = req.headers['x-timestamp'];
    
    // Check if required headers exist
    if (!apiKey || !signature || !timestamp) {
        return res.status(401).json({ error: 'Missing authentication headers' });
    }
    
    // Check timestamp (prevent replay attacks - 5 minutes tolerance)
    const now = Date.now();
    const requestTime = parseInt(timestamp);
    if (Math.abs(now - requestTime) > 300000) { // 5 minutes
        return res.status(401).json({ error: 'Request timestamp too old' });
    }
    
    // Get secret key from environment
    const SECRET_KEY = process.env.ADMIN_JWT_SECRET || 'MusicAI_App_Secret';
    if (!SECRET_KEY) {
        return res.status(500).json({ error: 'Server configuration error' });
    }
    
    // Recreate the signature (without body for compatibility)
    const method = req.method;
    const path = req.url; // Use url instead of originalUrl
    
    // WARNING: This removes body from signature, reducing security
    const stringToSign = `${method}\n${path}\n${timestamp}`;
    const expectedSignature = crypto
        .createHmac('sha256', SECRET_KEY)
        .update(stringToSign)
        .digest('hex');
    
    // Compare signatures
    if (signature !== expectedSignature) {
        return res.status(401).json({ error: 'Invalid signature' });
    }
    
    next();
}

module.exports = { verifySignature };
