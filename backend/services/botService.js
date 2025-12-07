const { customAlphabet } = require('nanoid');
const Bot = require('../models/Bot');
const Room = require('../models/Room');

const nanoid = customAlphabet('abcdefghijklmnopqrstuvwxyz0123456789', 8);

const createBot = async (botData) => {
  const botId = nanoid();
  
  const bot = new Bot({
    _id: botId,
    name: botData.name,
    persona: botData.persona,
    config: botData.config || {},
    assignedRooms: [],
    memory: [],
    active: true
  });
  
  await bot.save();
  return bot;
};

const getAllBots = async (activeOnly = true) => {
  const query = activeOnly ? { active: true } : {};
  return Bot.find(query).lean();
};

const getBot = async (botId) => {
  return Bot.findById(botId).lean();
};

const assignBotToRoom = async (botId, roomId) => {
  const bot = await Bot.findById(botId);
  if (!bot) return null;
  
  if (!bot.assignedRooms.includes(roomId)) {
    bot.assignedRooms.push(roomId);
    await bot.save();
  }
  
  const room = await Room.findById(roomId);
  if (room && !room.bots.includes(botId)) {
    room.bots.push(botId);
    await room.save();
  }
  
  return bot;
};

const unassignBotFromRoom = async (botId, roomId) => {
  const bot = await Bot.findById(botId);
  if (bot) {
    bot.assignedRooms = bot.assignedRooms.filter(id => id !== roomId);
    bot.memory = bot.memory.filter(m => m.roomId !== roomId);
    await bot.save();
  }
  
  const room = await Room.findById(roomId);
  if (room) {
    room.bots = room.bots.filter(id => id !== botId);
    await room.save();
  }
};

const autoAssignBotsToRoom = async (roomId, count = 2) => {
  const room = await Room.findById(roomId);
  if (!room || room.visibility !== 'public') return [];
  
  // Get available bots not already in this room
  const availableBots = await Bot.find({
    active: true,
    _id: { $nin: room.bots }
  }).limit(count);
  
  const assigned = [];
  for (const bot of availableBots) {
    if (room.bots.length >= count) break;
    await assignBotToRoom(bot._id, roomId);
    assigned.push(bot);
  }
  
  return assigned;
};

const getBotsReadyToRespond = async () => {
  const now = new Date();
  
  return Bot.find({
    active: true,
    assignedRooms: { $exists: true, $ne: [] },
    $or: [
      { cooldownUntil: null },
      { cooldownUntil: { $lte: now } }
    ]
  });
};

const updateBotCooldown = async (botId, delayMinutes) => {
  const cooldownUntil = new Date(Date.now() + delayMinutes * 60 * 1000);
  
  await Bot.findByIdAndUpdate(botId, {
    cooldownUntil,
    lastReplyAt: new Date()
  });
};

const updateBotMemory = async (botId, roomId, summary) => {
  const bot = await Bot.findById(botId);
  if (!bot) return;
  
  const existingIdx = bot.memory.findIndex(m => m.roomId === roomId);
  if (existingIdx >= 0) {
    bot.memory[existingIdx].summary = summary;
    bot.memory[existingIdx].updatedAt = new Date();
  } else {
    bot.memory.push({
      roomId,
      summary,
      updatedAt: new Date()
    });
  }
  
  await bot.save();
};

const getBotMemoryForRoom = async (botId, roomId) => {
  const bot = await Bot.findById(botId).lean();
  if (!bot) return null;
  
  const entry = bot.memory.find(m => m.roomId === roomId);
  return entry?.summary || null;
};

const incrementBotStats = async (botId) => {
  const bot = await Bot.findById(botId);
  if (!bot) return;
  
  const now = new Date();
  const hourAgo = new Date(now.getTime() - 60 * 60 * 1000);
  
  // Reset hourly counter if needed
  if (!bot.stats.hourResetAt || bot.stats.hourResetAt < hourAgo) {
    bot.stats.repliesThisHour = 0;
    bot.stats.hourResetAt = now;
  }
  
  bot.stats.totalReplies++;
  bot.stats.repliesThisHour++;
  
  await bot.save();
};

const canBotReply = async (botId) => {
  const bot = await Bot.findById(botId).lean();
  if (!bot || !bot.active) return false;
  
  const now = new Date();
  const hourAgo = new Date(now.getTime() - 60 * 60 * 1000);
  
  // Check hourly limit
  if (bot.stats.hourResetAt && bot.stats.hourResetAt > hourAgo) {
    if (bot.stats.repliesThisHour >= bot.config.maxRepliesPerHour) {
      return false;
    }
  }
  
  return true;
};

const getBotsInRoom = async (roomId) => {
  const room = await Room.findById(roomId).lean();
  if (!room || !room.bots.length) return [];
  
  return Bot.find({ _id: { $in: room.bots }, active: true }).lean();
};

module.exports = {
  createBot,
  getAllBots,
  getBot,
  assignBotToRoom,
  unassignBotFromRoom,
  autoAssignBotsToRoom,
  getBotsReadyToRespond,
  updateBotCooldown,
  updateBotMemory,
  getBotMemoryForRoom,
  incrementBotStats,
  canBotReply,
  getBotsInRoom
};
