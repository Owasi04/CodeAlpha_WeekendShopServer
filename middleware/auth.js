const jwt = require('jsonwebtoken');
const { sendError } = require('../utils/apiResponse');

const JWT_SECRET = process.env.JWT_SECRET || 'local_dev_secret_123'; // fallback for local dev

function authRequired(req, res, next) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;

  if (!token) {
    return sendError(res, 401, 'UNAUTHORIZED', 'Please log in first.');
  }

  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    req.user = decoded;
    next();
  } catch (err) {
    return sendError(res, 401, 'SESSION_EXPIRED', 'Session expired, please log in again.');
  }
}

module.exports = { authRequired, JWT_SECRET };
