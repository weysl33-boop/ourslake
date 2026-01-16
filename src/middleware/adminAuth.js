const jwt = require('jsonwebtoken');

function signAdminJwt(payload) {
  const secret = process.env.ADMIN_JWT_SECRET || 'change-me';
  return jwt.sign(payload, secret, { expiresIn: '2h' });
}

function requireAdmin(req, res, next) {
  try {
    const secret = process.env.ADMIN_JWT_SECRET || 'change-me';
    const hdr = req.headers.authorization || '';
    const token = hdr.startsWith('Bearer ') ? hdr.slice(7) : null;
    if (!token) return res.status(401).json({ error: 'unauthorized' });
    const decoded = jwt.verify(token, secret);
    if (!decoded || decoded.role !== 'admin') return res.status(403).json({ error: 'forbidden' });
    req.admin = decoded;
    return next();
  } catch (e) {
    return res.status(401).json({ error: 'unauthorized' });
  }
}

module.exports = { signAdminJwt, requireAdmin };

