const mongoose = require('mongoose');

const memoryEntrySchema = new mongoose.Schema({
  roomId: {
    type: String,
    required: true
  },
  summary: {
    type: String,
    default: ''
  },
  updatedAt: {
    type: Date,
    default: Date.now
  }
}, { _id: false });

const botSchema = new mongoose.Schema({
  _id: {
    type: String,
    required: true
  },
  name: {
    type: String,
    required: true
  },
  persona: {
    style: { type: String, required: true },
    domain: [{ type: String }],
    tone: { 
      type: String, 
      enum: ['curious', 'challenging', 'supportive', 'neutral'],
      default: 'neutral'
    },
    culture: { type: String, default: 'European' }
  },
  config: {
    minDelayMinutes: { type: Number, default: 5 },
    maxDelayMinutes: { type: Number, default: 60 },
    maxRepliesPerHour: { type: Number, default: 3 }
  },
  assignedRooms: [{
    type: String
  }],
  memory: [memoryEntrySchema],
  stats: {
    totalReplies: { type: Number, default: 0 },
    repliesThisHour: { type: Number, default: 0 },
    hourResetAt: { type: Date, default: Date.now }
  },
  lastReplyAt: {
    type: Date,
    default: null
  },
  cooldownUntil: {
    type: Date,
    default: null
  },
  active: {
    type: Boolean,
    default: true
  }
});

botSchema.index({ active: 1, cooldownUntil: 1 });
botSchema.index({ assignedRooms: 1 });

module.exports = mongoose.model('Bot', botSchema);
