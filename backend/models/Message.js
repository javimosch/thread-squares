const mongoose = require('mongoose');

const messageSchema = new mongoose.Schema({
  roomId: {
    type: String,
    required: true,
    index: true
  },
  nickname: {
    type: String,
    required: true
  },
  content: {
    type: String,
    required: true,
    maxlength: 200
  },
  mood: {
    type: String,
    enum: ['curious', 'neutral', 'positive', 'negative'],
    default: 'neutral'
  },
  stance: {
    type: String,
    enum: ['agree', 'neutral', 'disagree'],
    default: 'neutral'
  },
  isBot: {
    type: Boolean,
    default: false
  },
  createdAt: {
    type: Date,
    default: Date.now
  }
});

messageSchema.index({ roomId: 1, createdAt: -1 });

module.exports = mongoose.model('Message', messageSchema);
