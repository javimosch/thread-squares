const botService = require('../services/botService');

const listBots = async (req, res, next) => {
  try {
    const bots = await botService.getAllBots();
    res.json({
      bots: bots.map(b => ({
        id: b._id,
        name: b.name,
        persona: b.persona,
        assignedRooms: b.assignedRooms,
        active: b.active,
        lastReplyAt: b.lastReplyAt,
        stats: b.stats
      }))
    });
  } catch (error) {
    next(error);
  }
};

const getBot = async (req, res, next) => {
  try {
    const { id } = req.params;
    const bot = await botService.getBot(id);
    
    if (!bot) {
      return res.status(404).json({ error: 'Bot not found' });
    }
    
    res.json({
      id: bot._id,
      name: bot.name,
      persona: bot.persona,
      config: bot.config,
      assignedRooms: bot.assignedRooms,
      memory: bot.memory,
      stats: bot.stats,
      lastReplyAt: bot.lastReplyAt,
      cooldownUntil: bot.cooldownUntil,
      active: bot.active
    });
  } catch (error) {
    next(error);
  }
};

const assignBotsToRoom = async (req, res, next) => {
  try {
    const { id } = req.params;
    const count = parseInt(req.body.count) || 2;
    
    const assigned = await botService.autoAssignBotsToRoom(id, count);
    
    res.json({
      assigned: assigned.map(b => ({
        id: b._id,
        name: b.name
      })),
      count: assigned.length
    });
  } catch (error) {
    next(error);
  }
};

const getBotsInRoom = async (req, res, next) => {
  try {
    const { id } = req.params;
    const bots = await botService.getBotsInRoom(id);
    
    res.json({
      bots: bots.map(b => ({
        id: b._id,
        name: b.name,
        persona: b.persona,
        config: {
          minDelayMinutes: b.config.minDelayMinutes,
          maxDelayMinutes: b.config.maxDelayMinutes
        }
      }))
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  listBots,
  getBot,
  assignBotsToRoom,
  getBotsInRoom
};
