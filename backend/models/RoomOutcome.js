const mongoose = require('mongoose');

const roomOutcomeSchema = new mongoose.Schema({
  roomId: {
    type: String,
    required: true,
    index: true
  },
  type: {
    type: String,
    enum: ['agreement', 'open_question', 'reflection'],
    required: true
  },
  summary: {
    type: String,
    required: true,
    maxlength: 280
  },
  // Internal attribution, not exposed in API responses
  createdByNickname: {
    type: String
  },
  createdAt: {
    type: Date,
    default: Date.now
  }
});

roomOutcomeSchema.index({ roomId: 1, createdAt: 1 });

module.exports = mongoose.model('RoomOutcome', roomOutcomeSchema);
