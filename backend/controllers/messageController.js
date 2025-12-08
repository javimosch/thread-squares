const messageService = require('../services/messageService');
const roomService = require('../services/roomService');
const { getLatestConsensusPoint } = require('../services/consensusService');
const { broadcastToRoom } = require('./sseController');
const { getBotsInRoom } = require('../services/botService');
const { triggerBotResponseInRoom } = require('../services/botScheduler');

const sendMessage = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { text } = req.body;
    const odId = req.cookies?.odId || req.body.odId;
    
    if (!odId) {
      return res.status(401).json({ error: 'Must join room first' });
    }
    
    const participant = roomService.getParticipant(id, odId);
    
    if (!participant) {
      return res.status(401).json({ error: 'Not in this room' });
    }
    
    if (participant.mode !== 'participant') {
      return res.status(403).json({ error: 'Must activate to send messages' });
    }
    
    if (!text || typeof text !== 'string' || text.trim().length === 0) {
      return res.status(400).json({ error: 'Message text is required' });
    }
    
    if (text.length > 200) {
      return res.status(400).json({ error: 'Message must be 200 characters or less' });
    }
    
    const message = await messageService.createMessage(id, participant.nickname, text);
    const consensusPoint = getLatestConsensusPoint(message);
    
    // Broadcast message to room
    broadcastToRoom(id, {
      type: 'message',
      payload: message
    });
    
    // Broadcast consensus update
    broadcastToRoom(id, {
      type: 'consensus_point',
      payload: consensusPoint
    });

    // Schedule fast bot replies when bots are mentioned via @BotName or @all
    try {
      const botsInRoom = await getBotsInRoom(id);
      if (botsInRoom && botsInRoom.length > 0) {
        const lowerText = text.toLowerCase();

        const botsToTrigger = new Map();

        // Individual bot mention: @BotName
        const mentionedBot = botsInRoom.find(bot => {
          if (!bot.name) return false;
          const name = bot.name.toLowerCase();
          return lowerText.includes(`@${name}`);
        });

        if (mentionedBot) {
          botsToTrigger.set(mentionedBot._id.toString(), mentionedBot);
        }

        // @all tag: trigger a random subset of bots in the room
        if (lowerText.includes('@all')) {
          const maxBots = Math.min(botsInRoom.length, 3);
          const count = Math.max(1, Math.floor(Math.random() * maxBots) + 1);

          const shuffled = [...botsInRoom].sort(() => Math.random() - 0.5);
          for (let i = 0; i < count; i++) {
            const bot = shuffled[i];
            if (bot) {
              botsToTrigger.set(bot._id.toString(), bot);
            }
          }
        }

        // Schedule fast replies for selected bots
        if (botsToTrigger.size > 0) {
          const minDelaySeconds = 30;
          const maxDelaySeconds = 120;

          for (const bot of botsToTrigger.values()) {
            const delaySeconds = Math.floor(Math.random() * (maxDelaySeconds - minDelaySeconds + 1)) + minDelaySeconds;

            setTimeout(() => {
              triggerBotResponseInRoom(bot._id, id).catch(err => {
                console.error('Fast bot reply failed:', err.message);
              });
            }, delaySeconds * 1000);
          }
        }
      }
    } catch (err) {
      console.error('Error scheduling fast bot reply:', err.message);
    }
    
    res.status(201).json(message);
  } catch (error) {
    next(error);
  }
};

const getMessages = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { limit = 50, after } = req.query;
    
    const room = await roomService.getRoom(id);
    if (!room) {
      return res.status(404).json({ error: 'Room not found' });
    }
    
    const messages = await messageService.getMessages(id, parseInt(limit), after);
    
    res.json({ messages });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  sendMessage,
  getMessages
};
