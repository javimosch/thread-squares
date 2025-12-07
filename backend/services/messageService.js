const Message = require('../models/Message');
const { analyzeSentiment } = require('./sentimentService');
const { updateActivity } = require('./roomService');

const MAX_MESSAGES_PER_ROOM = 100;

const createMessage = async (roomId, nickname, content) => {
  const { mood, stance } = await analyzeSentiment(content);
  
  const message = new Message({
    roomId,
    nickname,
    content: content.trim().slice(0, 200),
    mood,
    stance
  });
  
  await message.save();
  await updateActivity(roomId);
  
  // Cleanup old messages if over limit
  const count = await Message.countDocuments({ roomId });
  if (count > MAX_MESSAGES_PER_ROOM) {
    const oldest = await Message.find({ roomId })
      .sort({ createdAt: 1 })
      .limit(count - MAX_MESSAGES_PER_ROOM);
    
    await Message.deleteMany({
      _id: { $in: oldest.map(m => m._id) }
    });
  }
  
  return {
    id: message._id.toString(),
    roomId: message.roomId,
    nickname: message.nickname,
    content: message.content,
    mood: message.mood,
    stance: message.stance,
    isBot: message.isBot || false,
    createdAt: message.createdAt
  };
};

const getMessages = async (roomId, limit = 50, after = null) => {
  const query = { roomId };
  
  if (after) {
    query.createdAt = { $gt: new Date(after) };
  }
  
  const messages = await Message.find(query)
    .sort({ createdAt: -1 })
    .limit(limit)
    .lean();
  
  return messages.reverse().map(m => ({
    id: m._id.toString(),
    roomId: m.roomId,
    nickname: m.nickname,
    content: m.content,
    mood: m.mood,
    stance: m.stance,
    isBot: m.isBot || false,
    createdAt: m.createdAt
  }));
};

const getRecentMessages = async (roomId, limit = 50) => {
  return getMessages(roomId, limit);
};

module.exports = {
  createMessage,
  getMessages,
  getRecentMessages
};
