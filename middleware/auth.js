const jwt = require('jsonwebtoken');

const JWT_SECRET = process.env.JWT_SECRET || 'local_dev_secret_123'; // fallback for local dev

function authRequired(req, res, next) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;

  if (!token) {
    return res.status(401).json({ message: 'Please log in first.' });
  }

  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    req.user = decoded;
    next();
  } catch (err) {
    return res.status(401).json({ message: 'Session expired, please log in again.' });
  }
}

module.exports = { authRequired, JWT_SECRET };
