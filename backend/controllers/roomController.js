const roomService = require('../services/roomService');
const { broadcastToRoom } = require('./sseController');
const { autoAssignBotsToRoom, getBotsInRoom } = require('../services/botService');
const Room = require('../models/Room');

const listRooms = async (req, res, next) => {
  try {
    const page = Math.max(parseInt(req.query.page, 10) || 1, 1);
    const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 10, 1), 50);

    const { rooms, total } = await roomService.getActiveRoomsPaged(page, limit);

    res.json({
      rooms,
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

const listInactiveRooms = async (req, res, next) => {
  try {
    const page = Math.max(parseInt(req.query.page, 10) || 1, 1);
    const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 10, 1), 50);

    const { rooms, total } = await roomService.getInactiveRoomsPaged(page, limit);

    res.json({
      rooms,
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

const createRoom = async (req, res, next) => {
  try {
    const { topic, visibility = 'unlisted' } = req.body;
    
    if (!topic || typeof topic !== 'string' || topic.trim().length === 0) {
      return res.status(400).json({ error: 'Topic is required' });
    }
    
    if (topic.length > 100) {
      return res.status(400).json({ error: 'Topic must be 100 characters or less' });
    }
    
    if (!['public', 'unlisted'].includes(visibility)) {
      return res.status(400).json({ error: 'Invalid visibility' });
    }
    
    const room = await roomService.createRoom(topic, visibility);
    
    // Auto-assign bots to public rooms
    let assignedBots = [];
    if (visibility === 'public') {
      const botCount = parseInt(process.env.BOT_AUTO_ASSIGN_COUNT) || 2;
      assignedBots = await autoAssignBotsToRoom(room._id, botCount);
    }
    
    res.status(201).json({
      id: room._id,
      topic: room.topic,
      visibility: room.visibility,
      bots: assignedBots.map(b => ({ id: b._id, name: b.name })),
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
    const bots = await getBotsInRoom(id);
    
    res.json({
      ...room,
      participants: participants.map(p => ({
        nickname: p.nickname,
        mode: p.mode
      })),
      bots: bots.map(b => ({
        id: b._id,
        name: b.name,
        persona: b.persona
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

const spectateRoom = async (req, res, next) => {
  try {
    const { id } = req.params;
    const odId = req.cookies?.odId || `spectator_${Date.now()}_${Math.random().toString(36).slice(2)}`;
    
    const result = await roomService.addSpectator(id, odId);
    
    if (!result) {
      return res.status(404).json({ error: 'Room not found' });
    }
    
    res.cookie('odId', odId, {
      httpOnly: true,
      maxAge: 24 * 60 * 60 * 1000
    });
    
    res.json({
      odId,
      mode: 'spectator',
      spectating: true
    });
  } catch (error) {
    next(error);
  }
};

const getRoomMeta = async (req, res, next) => {
  try {
    const { id } = req.params;
    const room = await Room.findById(id).lean();

    if (!room) {
      return res.status(404).json({ error: 'Room not found' });
    }

    res.json({
      id: room._id,
      topic: room.topic,
      active: room.active,
      createdAt: room.createdAt,
      lastActivityAt: room.lastActivityAt
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  listRooms,
  listInactiveRooms,
  createRoom,
  getRoom,
  joinRoom,
  activateParticipant,
  leaveRoom,
  spectateRoom,
  getRoomMeta
};
