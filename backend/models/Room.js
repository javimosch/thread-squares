const mongoose = require('mongoose');

const roomSchema = new mongoose.Schema({
  _id: {
    type: String,
    required: true
  },
  topic: {
    type: String,
    required: true,
    maxlength: 100,
    trim: true
  },
  active: {
    type: Boolean,
    default: true
  },
  visibility: {
    type: String,
    enum: ['public', 'unlisted'],
    default: 'unlisted'
  },
  onlineCount: {
    type: Number,
    default: 0
  },
  spectatorCount: {
    type: Number,
    default: 0
  },
  bots: [{
    type: String
  }],
  lastMessagePreview: {
    type: String,
    default: ''
  },
  createdAt: {
    type: Date,
    default: Date.now
  },
  lastActivityAt: {
    type: Date,
    default: Date.now
  }
});

roomSchema.index({ active: 1, lastActivityAt: -1 });
roomSchema.index({ visibility: 1, active: 1 });

module.exports = mongoose.model('Room', roomSchema);
