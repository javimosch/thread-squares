const roomService = require('../services/roomService');
const { broadcastToRoom } = require('./sseController');

const listRooms = async (req, res, next) => {
  try {
    const rooms = await roomService.getActiveRooms();
    res.json({ rooms });
  } catch (error) {
    next(error);
  }
};

const createRoom = async (req, res, next) => {
  try {
    const { topic } = req.body;
    
    if (!topic || typeof topic !== 'string' || topic.trim().length === 0) {
      return res.status(400).json({ error: 'Topic is required' });
    }
    
    if (topic.length > 100) {
      return res.status(400).json({ error: 'Topic must be 100 characters or less' });
    }
    
    const room = await roomService.createRoom(topic);
    
    res.status(201).json({
      id: room._id,
      topic: room.topic,
      createdAt: room.createdAt
    });
  } catch (error) {
    next(error);
  }
};

const getRoom = async (req, res, next) => {
  try {
    const { id } = req.params;
    const room = await roomService.getRoom(id);
    
    if (!room) {
      return res.status(404).json({ error: 'Room not found' });
    }
    
    const participants = roomService.getRoomParticipants(id);
    
    res.json({
      ...room,
      participants: participants.map(p => ({
        nickname: p.nickname,
        mode: p.mode
      }))
    });
  } catch (error) {
    next(error);
  }
};

const joinRoom = async (req, res, next) => {
  try {
    const { id } = req.params;
    const odId = req.cookies?.odId || req.body.odId || `user_${Date.now()}_${Math.random().toString(36).slice(2)}`;
    
    const participant = await roomService.joinRoom(id, odId);
    
    if (!participant) {
      return res.status(404).json({ error: 'Room not found' });
    }
    
    // Set cookie for user identification
    res.cookie('odId', odId, {
      httpOnly: true,
      maxAge: 24 * 60 * 60 * 1000 // 24 hours
    });
    
    // Broadcast join event
    broadcastToRoom(id, {
      type: 'user_joined',
      payload: { nickname: participant.nickname }
    });
    
    res.json({
      odId,
      nickname: participant.nickname,
      mode: participant.mode
    });
  } catch (error) {
    next(error);
  }
};

const activateParticipant = async (req, res, next) => {
  try {
    const { id } = req.params;
    const odId = req.cookies?.odId || req.body.odId;
    
    if (!odId) {
      return res.status(400).json({ error: 'Must join room first' });
    }
    
    const participant = await roomService.activateParticipant(id, odId);
    
    if (!participant) {
      return res.status(404).json({ error: 'Participant not found' });
    }
    
    res.json({
      nickname: participant.nickname,
      mode: participant.mode
    });
  } catch (error) {
    next(error);
  }
};

const leaveRoom = async (req, res, next) => {
  try {
    const { id } = req.params;
    const odId = req.cookies?.odId || req.body.odId;
    
    if (!odId) {
      return res.status(400).json({ error: 'Must join room first' });
    }
    
    const participant = await roomService.leaveRoom(id, odId);
    
    if (participant) {
      broadcastToRoom(id, {
        type: 'user_left',
        payload: { nickname: participant.nickname }
      });
    }
    
    res.json({ success: true });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  listRooms,
  createRoom,
  getRoom,
  joinRoom,
  activateParticipant,
  leaveRoom
};
