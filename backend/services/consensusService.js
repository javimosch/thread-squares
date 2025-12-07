const Message = require('../models/Message');

// Coordinate mappings
const stanceValues = {
  disagree: -1,
  neutral: 0,
  agree: 1
};

const moodValues = {
  negative: -1,
  neutral: 0,
  curious: 0.4,
  positive: 1
};

const calculateConsensus = async (roomId) => {
  const messages = await Message.find({ roomId })
    .sort({ createdAt: -1 })
    .limit(100)
    .lean();
  
  if (messages.length === 0) {
    return {
      points: [],
      center: { x: 0, y: 0 },
      tension: 0,
      distribution: {
        mood: { curious: 0, neutral: 0, positive: 0, negative: 0 },
        stance: { agree: 0, neutral: 0, disagree: 0 }
      },
      messageCount: 0
    };
  }
  
  const points = [];
  const distribution = {
    mood: { curious: 0, neutral: 0, positive: 0, negative: 0 },
    stance: { agree: 0, neutral: 0, disagree: 0 }
  };
  
  let sumX = 0;
  let sumY = 0;
  
  for (const msg of messages) {
    const x = stanceValues[msg.stance] || 0;
    const y = moodValues[msg.mood] || 0;
    
    points.push({
      x,
      y,
      user: msg.nickname,
      messageId: msg._id.toString()
    });
    
    sumX += x;
    sumY += y;
    
    distribution.mood[msg.mood] = (distribution.mood[msg.mood] || 0) + 1;
    distribution.stance[msg.stance] = (distribution.stance[msg.stance] || 0) + 1;
  }
  
  const n = messages.length;
  const center = {
    x: sumX / n,
    y: sumY / n
  };
  
  // Calculate tension as standard deviation from center
  let variance = 0;
  for (const point of points) {
    const dx = point.x - center.x;
    const dy = point.y - center.y;
    variance += dx * dx + dy * dy;
  }
  const tension = Math.min(1, Math.sqrt(variance / n) / Math.sqrt(2));
  
  return {
    points,
    center,
    tension,
    distribution,
    messageCount: n
  };
};

const getLatestConsensusPoint = (message) => {
  return {
    x: stanceValues[message.stance] || 0,
    y: moodValues[message.mood] || 0,
    user: message.nickname,
    messageId: message.id
  };
};

module.exports = {
  calculateConsensus,
  getLatestConsensusPoint,
  stanceValues,
  moodValues
};
