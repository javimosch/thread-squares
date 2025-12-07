const Room = require('../models/Room');
const Bot = require('../models/Bot');

const getPublicFeed = async (req, res, next) => {
  try {
    const rooms = await Room.find({
      active: true,
      visibility: 'public'
    })
      .sort({ lastActivityAt: -1 })
      .limit(20)
      .lean();
    
    // Enrich with bot names
    const feed = await Promise.all(rooms.map(async (room) => {
      let botNames = [];
      if (room.bots && room.bots.length > 0) {
        const bots = await Bot.find({ _id: { $in: room.bots } }).lean();
        botNames = bots.map(b => b.name);
      }
      
      return {
        id: room._id,
        topic: room.topic,
        onlineCount: room.onlineCount,
        spectatorCount: room.spectatorCount || 0,
        botCount: room.bots?.length || 0,
        botNames,
        lastMessagePreview: room.lastMessagePreview || '',
        lastActivityAt: room.lastActivityAt,
        createdAt: room.createdAt
      };
    }));
    
    res.json({ rooms: feed });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getPublicFeed
};
