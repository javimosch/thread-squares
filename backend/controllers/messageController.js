const messageService = require('../services/messageService');
const roomService = require('../services/roomService');
const { getLatestConsensusPoint } = require('../services/consensusService');
const { broadcastToRoom } = require('./sseController');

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
