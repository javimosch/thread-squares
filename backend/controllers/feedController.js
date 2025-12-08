const Room = require('../models/Room');
const Bot = require('../models/Bot');
const { getPlatformStats } = require('../services/statsService');

const getPublicFeed = async (req, res, next) => {
  try {
    const page = Math.max(parseInt(req.query.page, 10) || 1, 1);
    const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 10, 1), 50);
    const skip = (page - 1) * limit;

    const baseFilter = {
      active: true,
      visibility: 'public'
    };

    const [rooms, total] = await Promise.all([
      Room.find(baseFilter)
        .sort({ lastActivityAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      Room.countDocuments(baseFilter)
    ]);
    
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

    const stats = await getPlatformStats();

    const last24h = new Date(Date.now() - 24 * 60 * 60 * 1000);
    const recentClosed = await Room.find({
      active: false,
      lastActivityAt: { $gte: last24h }
    })
      .sort({ lastActivityAt: -1 })
      .limit(10)
      .select('_id topic lastActivityAt')
      .lean();
    
    res.json({
      rooms: feed,
      stats,
      recentClosed: recentClosed.map(r => ({
        id: r._id,
        topic: r.topic,
        lastActivityAt: r.lastActivityAt
      })),
      pagination: {
        page,
        limit,
        total,
        hasMore: page * limit < total
      }
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getPublicFeed
};
