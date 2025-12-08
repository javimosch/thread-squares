const Bot = require('../models/Bot');
const Message = require('../models/Message');
const Room = require('../models/Room');
const { 
  getBotsReadyToRespond, 
  updateBotCooldown, 
  incrementBotStats,
  canBotReply,
  getBotsInRoom
} = require('./botService');
const { generateBotResponse, updateBotRoomMemory } = require('./botResponseService');
const { broadcastToRoom } = require('../controllers/sseController');
const { getLatestConsensusPoint } = require('./consensusService');

// Global rate limiting
let completionsInWindow = 0;
let windowStart = Date.now();
const WINDOW_MS = 5 * 60 * 1000; // 5 minutes
const MAX_COMPLETIONS_PER_WINDOW = parseInt(process.env.BOT_MAX_COMPLETIONS_PER_5MIN) || 10;

const resetWindowIfNeeded = () => {
  const now = Date.now();
  if (now - windowStart > WINDOW_MS) {
    completionsInWindow = 0;
    windowStart = now;
  }
};

const triggerBotResponseInRoom = async (botId, roomId) => {
  try {
    if (!canMakeCompletion()) {
      console.log(`Rate limit reached, skipping bot ${botId} for room ${roomId}`);
      return false;
    }

    const bot = await Bot.findById(botId);
    if (!bot || !bot.active) return false;

    if (!bot.assignedRooms || !bot.assignedRooms.includes(roomId)) {
      console.log(`Bot ${bot.name} not assigned to room ${roomId}, skipping`);
      return false;
    }

    const canReply = await canBotReply(bot._id);
    if (!canReply) {
      console.log(`Bot ${bot.name} at hourly limit, skipping`);
      return false;
    }

    return respondInRoom(bot, roomId);
  } catch (error) {
    console.error('Error triggering bot response in room:', error.message);
    return false;
  }
};

const canMakeCompletion = () => {
  resetWindowIfNeeded();
  return completionsInWindow < MAX_COMPLETIONS_PER_WINDOW;
};

const getRandomDelay = (minMinutes, maxMinutes) => {
  return Math.floor(Math.random() * (maxMinutes - minMinutes + 1)) + minMinutes;
};

const BOT_BOT_TAGS_MODE = process.env.BOT_BOT_TAGS_MODE || 'limited'; // off | limited | unlimited

const respondInRoom = async (bot, roomId) => {
  // Check room is still active
  const room = await Room.findById(roomId);
  if (!room || !room.active) {
    console.log(`Room ${roomId} inactive, skipping`);
    return false;
  }

  console.log(`Bot ${bot.name} responding in room ${roomId}...`);

  // Generate response
  const response = await generateBotResponse(bot, roomId);
  if (!response) {
    console.log(`Bot ${bot.name} failed to generate response`);
    return false;
  }

  completionsInWindow++;

  // Create message
  const message = new Message({
    roomId,
    nickname: bot.name,
    content: response.content,
    mood: response.mood,
    stance: response.stance,
    isBot: true
  });

  await message.save();

  // Update room
  room.lastActivityAt = new Date();
  room.lastMessagePreview = response.content.slice(0, 50);
  await room.save();

  // Broadcast to room
  const messageData = {
    id: message._id.toString(),
    roomId: message.roomId,
    nickname: message.nickname,
    content: message.content,
    mood: message.mood,
    stance: message.stance,
    createdAt: message.createdAt,
    isBot: true
  };

  broadcastToRoom(roomId, {
    type: 'message',
    payload: messageData
  });

  broadcastToRoom(roomId, {
    type: 'consensus_point',
    payload: getLatestConsensusPoint(messageData)
  });

  // Allow bots to tag each other using @Name / @all with guards
  if (BOT_BOT_TAGS_MODE !== 'off') {
    try {
      const botsInRoom = await getBotsInRoom(roomId);
      if (botsInRoom && botsInRoom.length > 0) {
        const lowerText = (response.content || '').toLowerCase();

        const botsToTrigger = new Map();

        // Individual bot mention: @OtherBotName (never self)
        const mentionedBot = botsInRoom.find(otherBot => {
          if (!otherBot.name) return false;
          const name = otherBot.name.toLowerCase();
          if (otherBot._id.toString() === bot._id.toString()) return false;
          return lowerText.includes(`@${name}`);
        });

        if (mentionedBot) {
          botsToTrigger.set(mentionedBot._id.toString(), mentionedBot);
        }

        // @all from bots: fanout is guarded by BOT_BOT_TAGS_MODE
        if (lowerText.includes('@all')) {
          let maxBots = Math.min(botsInRoom.length, 3);

          if (BOT_BOT_TAGS_MODE === 'limited') {
            // In limited mode, bots can at most trigger one other bot via @all
            maxBots = 1;
          }

          const count = Math.max(1, Math.min(maxBots, botsInRoom.length));

          const shuffled = [...botsInRoom].sort(() => Math.random() - 0.5);
          let added = 0;
          for (const otherBot of shuffled) {
            if (!otherBot || otherBot._id.toString() === bot._id.toString()) continue;
            botsToTrigger.set(otherBot._id.toString(), otherBot);
            added++;
            if (added >= count) break;
          }
        }

        if (botsToTrigger.size > 0) {
          const minDelaySeconds = 30;
          const maxDelaySeconds = 120;

          for (const targetBot of botsToTrigger.values()) {
            const delaySeconds = Math.floor(Math.random() * (maxDelaySeconds - minDelaySeconds + 1)) + minDelaySeconds;

            setTimeout(() => {
              triggerBotResponseInRoom(targetBot._id, roomId).catch(err => {
                console.error('Fast bot-bot reply failed:', err.message);
              });
            }, delaySeconds * 1000);
          }
        }
      }
    } catch (error) {
      console.error('Error scheduling bot-bot fast replies:', error.message);
    }
  }

  // Update bot stats and cooldown
  await incrementBotStats(bot._id);
  const delay = getRandomDelay(bot.config.minDelayMinutes, bot.config.maxDelayMinutes);
  await updateBotCooldown(bot._id, delay);

  console.log(`Bot ${bot.name} posted: "${response.content}" (next in ${delay}min)`);

  // Update memory occasionally (1 in 3 chance)
  if (Math.random() < 0.33) {
    await updateBotRoomMemory(bot, roomId);
  }

  return true;
};

const processBot = async (bot) => {
  if (!canMakeCompletion()) {
    console.log(`Rate limit reached, skipping bot ${bot.name}`);
    return false;
  }

  const canReply = await canBotReply(bot._id);
  if (!canReply) {
    console.log(`Bot ${bot.name} at hourly limit, skipping`);
    return false;
  }

  // Pick a random room from assigned rooms
  if (!bot.assignedRooms.length) return false;

  const roomIdx = Math.floor(Math.random() * bot.assignedRooms.length);
  const roomId = bot.assignedRooms[roomIdx];

  return respondInRoom(bot, roomId);
};

const runSchedulerCycle = async () => {
  try {
    const readyBots = await getBotsReadyToRespond();
    
    if (readyBots.length === 0) return;
    
    console.log(`Bot scheduler: ${readyBots.length} bots ready`);
    
    let processed = 0;
    for (const bot of readyBots) {
      if (!canMakeCompletion()) break;
      
      const success = await processBot(bot);
      if (success) processed++;
      
      // Small delay between bot actions
      await new Promise(r => setTimeout(r, 1000));
    }
    
    if (processed > 0) {
      console.log(`Bot scheduler: ${processed} bots responded this cycle`);
    }
  } catch (error) {
    console.error('Bot scheduler error:', error.message);
  }
};

let schedulerInterval = null;

const startBotScheduler = () => {
  const intervalMs = parseInt(process.env.BOT_SCHEDULER_INTERVAL_MS) || 60000;
  
  console.log(`Starting bot scheduler (interval: ${intervalMs}ms)`);
  
  // Run once immediately
  setTimeout(runSchedulerCycle, 5000);
  
  // Then run on interval
  schedulerInterval = setInterval(runSchedulerCycle, intervalMs);
};

const stopBotScheduler = () => {
  if (schedulerInterval) {
    clearInterval(schedulerInterval);
    schedulerInterval = null;
    console.log('Bot scheduler stopped');
  }
};

module.exports = {
  startBotScheduler,
  stopBotScheduler,
  runSchedulerCycle,
  triggerBotResponseInRoom
};
