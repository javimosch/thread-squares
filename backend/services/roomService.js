const { customAlphabet } = require('nanoid');
const Room = require('../models/Room');
const { generateUniquePseudonym } = require('./pseudonymService');

const nanoid = customAlphabet('abcdefghijklmnopqrstuvwxyz0123456789', 6);

// In-memory participant store
const participants = {};
// In-memory spectator store (just count per room)
const spectators = {};

const createRoom = async (topic, visibility = 'unlisted') => {
  const roomId = nanoid();
  
  const room = new Room({
    _id: roomId,
    topic: topic.trim().slice(0, 100),
    active: true,
    visibility,
    onlineCount: 0,
    spectatorCount: 0,
    bots: []
  });
  
  await room.save();
  participants[roomId] = {};
  spectators[roomId] = new Set();
  
  return room;
};

const getActiveRoomsPaged = async (page = 1, limit = 50) => {
  const pageNum = Math.max(page, 1);
  const pageLimit = Math.max(Math.min(limit, 100), 1);
  const skip = (pageNum - 1) * pageLimit;

  const filter = { active: true };

  const [rooms, total] = await Promise.all([
    Room.find(filter)
      .sort({ lastActivityAt: -1 })
      .skip(skip)
      .limit(pageLimit)
      .lean(),
    Room.countDocuments(filter)
  ]);
  
  return {
    rooms: rooms.map(r => ({
      id: r._id,
      topic: r.topic,
      visibility: r.visibility || 'unlisted',
      onlineCount: r.onlineCount,
      spectatorCount: r.spectatorCount || 0,
      botCount: r.bots?.length || 0,
      createdAt: r.createdAt
    })),
    total
  };
};

const getInactiveRoomsPaged = async (page = 1, limit = 50) => {
  const pageNum = Math.max(page, 1);
  const pageLimit = Math.max(Math.min(limit, 100), 1);
  const skip = (pageNum - 1) * pageLimit;

  const filter = { active: false };

  const [rooms, total] = await Promise.all([
    Room.find(filter)
      .sort({ lastActivityAt: -1 })
      .skip(skip)
      .limit(pageLimit)
      .lean(),
    Room.countDocuments(filter)
  ]);

  return {
    rooms: rooms.map(r => ({
      id: r._id,
      topic: r.topic,
      visibility: r.visibility || 'unlisted',
      onlineCount: r.onlineCount,
      spectatorCount: r.spectatorCount || 0,
      botCount: r.bots?.length || 0,
      createdAt: r.createdAt,
      lastActivityAt: r.lastActivityAt
    })),
    total
  };
};

const getActiveRooms = async () => {
  const { rooms } = await getActiveRoomsPaged(1, 50);
  return rooms;
};

const getRoom = async (roomId) => {
  const room = await Room.findById(roomId).lean();
  if (!room || !room.active) return null;
  
  return {
    id: room._id,
    topic: room.topic,
    visibility: room.visibility || 'unlisted',
    onlineCount: room.onlineCount,
    spectatorCount: room.spectatorCount || 0,
    bots: room.bots || [],
    lastMessagePreview: room.lastMessagePreview || '',
    createdAt: room.createdAt,
    lastActivityAt: room.lastActivityAt
  };
};

const joinRoom = async (roomId, odId) => {
  const room = await Room.findById(roomId);
  if (!room || !room.active) return null;
  
  if (!participants[roomId]) {
    participants[roomId] = {};
  }
  
  // Check if user already in room
  if (participants[roomId][odId]) {
    return participants[roomId][odId];
  }
  
  const existingNames = Object.values(participants[roomId]).map(p => p.nickname);
  const nickname = generateUniquePseudonym(existingNames);
  
  const participant = {
    odId,
    nickname,
    mode: 'spectator',
    joinedAt: new Date()
  };
  
  participants[roomId][odId] = participant;
  room.onlineCount = Object.keys(participants[roomId]).length;
  room.lastActivityAt = new Date();
  await room.save();
  
  return participant;
};

const activateParticipant = async (roomId, odId) => {
  if (!participants[roomId]?.[odId]) return null;
  
  participants[roomId][odId].mode = 'participant';
  
  await Room.findByIdAndUpdate(roomId, { lastActivityAt: new Date() });
  
  return participants[roomId][odId];
};

const leaveRoom = async (roomId, odId) => {
  if (!participants[roomId]?.[odId]) return;
  
  const participant = participants[roomId][odId];
  delete participants[roomId][odId];
  
  const room = await Room.findById(roomId);
  if (room) {
    room.onlineCount = Math.max(0, Object.keys(participants[roomId]).length);
    room.lastActivityAt = new Date();
    await room.save();
  }
  
  return participant;
};

const getParticipant = (roomId, odId) => {
  return participants[roomId]?.[odId] || null;
};

const getRoomParticipants = (roomId) => {
  return Object.values(participants[roomId] || {});
};

const updateActivity = async (roomId) => {
  await Room.findByIdAndUpdate(roomId, { lastActivityAt: new Date() });
};

const expireInactiveRooms = async (inactiveMinutes = 30) => {
  const cutoff = new Date(Date.now() - inactiveMinutes * 60 * 1000);
  
  const expiredRooms = await Room.find({
    active: true,
    lastActivityAt: { $lt: cutoff }
  });
  
  for (const room of expiredRooms) {
    room.active = false;
    await room.save();
    delete participants[room._id];
    console.log(`Room expired: ${room._id} (${room.topic})`);
  }
  
  return expiredRooms.length;
};

// Spectator management
const addSpectator = async (roomId, odId) => {
  const room = await Room.findById(roomId);
  if (!room || !room.active) return null;
  
  if (!spectators[roomId]) {
    spectators[roomId] = new Set();
  }
  
  spectators[roomId].add(odId);
  room.spectatorCount = spectators[roomId].size;
  await room.save();
  
  return { spectating: true, roomId };
};

const removeSpectator = async (roomId, odId) => {
  if (spectators[roomId]) {
    spectators[roomId].delete(odId);
    const room = await Room.findById(roomId);
    if (room) {
      room.spectatorCount = spectators[roomId].size;
      await room.save();
    }
  }
};

const getSpectatorCount = (roomId) => {
  return spectators[roomId]?.size || 0;
};

// Initialize participants from DB on startup
const initializeParticipants = async () => {
  const activeRooms = await Room.find({ active: true });
  for (const room of activeRooms) {
    participants[room._id] = {};
    spectators[room._id] = new Set();
    // Reset counts since server restarted
    room.onlineCount = 0;
    room.spectatorCount = 0;
    await room.save();
  }
  console.log(`Initialized ${activeRooms.length} active rooms`);
};

module.exports = {
  createRoom,
  getActiveRooms,
  getActiveRoomsPaged,
  getInactiveRoomsPaged,
  getRoom,
  joinRoom,
  activateParticipant,
  leaveRoom,
  getParticipant,
  getRoomParticipants,
  updateActivity,
  expireInactiveRooms,
  initializeParticipants,
  addSpectator,
  removeSpectator,
  getSpectatorCount
};
