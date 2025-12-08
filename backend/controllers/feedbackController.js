const Feedback = require('../models/Feedback');

const createFeedback = async (req, res, next) => {
  try {
    const message = (req.body && typeof req.body.message === 'string') ? req.body.message.trim() : '';

    if (!message) {
      return res.status(400).json({ error: 'Message is required' });
    }

    if (message.length > 1000) {
      return res.status(400).json({ error: 'Message is too long' });
    }

    const doc = await Feedback.create({
      message,
      userAgent: req.headers['user-agent'] || '',
      path: req.headers.referer || ''
    });

    res.status(201).json({ id: doc._id });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  createFeedback
};
