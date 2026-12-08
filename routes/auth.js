const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { ObjectId } = require('mongodb');
const { getDatabase } = require('../db');
const { authRequired, JWT_SECRET } = require('../middleware/auth');
const { sendError } = require('../utils/apiResponse');

const router = express.Router();

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function makeToken(user) {
  return jwt.sign(
    { id: user._id.toString(), name: user.name, email: user.email },
    JWT_SECRET,
    { expiresIn: '7d' }
  );
}

function formatUser(user) {
  return {
    id: user._id,
    name: user.name,
    email: user.email,
    createdAt: user.createdAt
  };
}

router.post('/register', async (req, res) => {
  try {
    const { name, email, password } = req.body || {};

    if (!name || !email || !password) {
      return sendError(res, 422, 'VALIDATION_ERROR', 'Name, email, and password are required.');
    }
    const cleanName = String(name).trim();
    const cleanEmail = String(email).trim().toLowerCase();

    if (cleanName.length < 2) {
      return sendError(res, 422, 'VALIDATION_ERROR', 'Name must be at least 2 characters.');
    }
    if (!EMAIL_RE.test(cleanEmail)) {
      return sendError(res, 422, 'VALIDATION_ERROR', 'Please enter a valid email address.');
    }
    if (String(password).length < 6) {
      return sendError(res, 422, 'VALIDATION_ERROR', 'Password should be at least 6 characters.');
    }

    const users = getDatabase().collection('users');
    const existing = await users.findOne({ email: cleanEmail });
    if (existing) {
      return sendError(res, 409, 'EMAIL_EXISTS', 'An account with that email already exists.');
    }

    const hashedPassword = await bcrypt.hash(String(password), 10);
    const now = new Date();
    const user = {
      name: cleanName,
      email: cleanEmail,
      password: hashedPassword,
      createdAt: now,
      updatedAt: now
    };
    const { insertedId } = await users.insertOne(user);
    user._id = insertedId;

    const token = makeToken(user);
    return res.status(201).json({
      token,
      user: formatUser(user)
    });
  } catch (err) {
    console.error('register err:', err);
    if (err.code === 11000) {
      return sendError(res, 409, 'EMAIL_EXISTS', 'An account with that email already exists.');
    }
    return sendError(res, 500, 'REGISTER_FAILED', 'Something went wrong creating your account.');
  }
});

router.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body || {};

    if (!email || !password) {
      return sendError(res, 422, 'VALIDATION_ERROR', 'Email and password are required.');
    }

    const user = await getDatabase()
      .collection('users')
      .findOne({ email: String(email).trim().toLowerCase() });
    if (!user) {
      return sendError(res, 401, 'INVALID_CREDENTIALS', 'Invalid email or password.');
    }

    const ok = await bcrypt.compare(String(password), user.password);
    if (!ok) {
      return sendError(res, 401, 'INVALID_CREDENTIALS', 'Invalid email or password.');
    }

    const token = makeToken(user);
    return res.json({
      token,
      user: formatUser(user)
    });
  } catch (err) {
    console.error('login err:', err);
    return sendError(res, 500, 'LOGIN_FAILED', 'Failed to log in.');
  }
});

router.post('/logout', (req, res) => {
  return res.json({ ok: true, message: 'Signed out successfully.' });
});

router.get('/me', authRequired, async (req, res) => {
  try {
    if (!ObjectId.isValid(req.user.id)) {
      return sendError(res, 404, 'USER_NOT_FOUND', 'User not found.');
    }
    const user = await getDatabase()
      .collection('users')
      .findOne({ _id: new ObjectId(req.user.id) });
    if (!user) {
      return sendError(res, 404, 'USER_NOT_FOUND', 'User not found.');
    }
    return res.json({ user: formatUser(user) });
  } catch (err) {
    return sendError(res, 500, 'USER_LOAD_FAILED', 'Could not load user.');
  }
});

router.patch('/me', authRequired, async (req, res) => {
  try {
    if (!ObjectId.isValid(req.user.id)) {
      return sendError(res, 404, 'USER_NOT_FOUND', 'User not found.');
    }
    const rawName = req.body?.name;
    const cleanName = typeof rawName === 'string' ? rawName.trim() : '';
    if (cleanName.length < 2 || cleanName.length > 80) {
      return sendError(
        res,
        422,
        'VALIDATION_ERROR',
        'Name must be between 2 and 80 characters.'
      );
    }

    const users = getDatabase().collection('users');
    const result = await users.findOneAndUpdate(
      { _id: new ObjectId(req.user.id) },
      { $set: { name: cleanName, updatedAt: new Date() } },
      { returnDocument: 'after' }
    );

    const updatedUser = result?.value || result;
    if (!updatedUser) {
      return sendError(res, 404, 'USER_NOT_FOUND', 'User not found.');
    }

    return res.json({ user: formatUser(updatedUser) });
  } catch (err) {
    console.error('update profile err:', err);
    return sendError(res, 500, 'PROFILE_UPDATE_FAILED', 'Could not update profile.');
  }
});

module.exports = router;
