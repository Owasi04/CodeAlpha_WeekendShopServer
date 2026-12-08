const express = require('express');
const { getDatabase } = require('../db');
const { sendError } = require('../utils/apiResponse');

const router = express.Router();
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

router.post('/', async (req, res) => {
  try {
    const { name, email, subject, message } = req.body || {};

    const cleanName = typeof name === 'string' ? name.trim() : '';
    const cleanEmail = typeof email === 'string' ? email.trim().toLowerCase() : '';
    const cleanSubject = typeof subject === 'string' ? subject.trim() : '';
    const cleanMessage = typeof message === 'string' ? message.trim() : '';

    if (cleanName.length < 2) {
      return sendError(res, 422, 'VALIDATION_ERROR', 'Please enter your name (at least 2 characters).');
    }
    if (!EMAIL_RE.test(cleanEmail)) {
      return sendError(res, 422, 'VALIDATION_ERROR', 'Please enter a valid email address.');
    }
    if (cleanSubject.length < 3) {
      return sendError(res, 422, 'VALIDATION_ERROR', 'Please enter a short subject.');
    }
    if (cleanMessage.length < 10) {
      return sendError(
        res,
        422,
        'VALIDATION_ERROR',
        'Please include at least 10 characters in your message.'
      );
    }

    const now = new Date();
    const inquiry = {
      name: cleanName,
      email: cleanEmail,
      subject: cleanSubject,
      message: cleanMessage,
      status: 'open',
      createdAt: now
    };

    const { insertedId } = await getDatabase().collection('inquiries').insertOne(inquiry);

    return res.status(201).json({
      ticketId: insertedId.toString().slice(-6).toUpperCase(),
      inquiryId: insertedId,
      message: 'Thanks for reaching out! Our studio team will reply within 1 business day.'
    });
  } catch (err) {
    console.error('contact err:', err);
    return sendError(res, 500, 'CONTACT_SUBMIT_FAILED', 'Could not send message. Please try again.');
  }
});

module.exports = router;
