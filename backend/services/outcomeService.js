const RoomOutcome = require('../models/RoomOutcome');
const Room = require('../models/Room');

const MAX_OUTCOMES_PER_ROOM = 5;

const listOutcomes = async (roomId) => {
  const outcomes = await RoomOutcome.find({ roomId })
    .sort({ createdAt: 1 })
    .lean();

  return outcomes.map(o => ({
    id: o._id.toString(),
    type: o.type,
    summary: o.summary,
    createdAt: o.createdAt
  }));
};

const createOutcome = async (roomId, type, summary, nickname = null) => {
  // Check room exists
  const room = await Room.findById(roomId).lean();
  if (!room) {
    throw new Error('Room not found');
  }

  // Check limit
  const count = await RoomOutcome.countDocuments({ roomId });
  if (count >= MAX_OUTCOMES_PER_ROOM) {
    throw new Error(`Maximum ${MAX_OUTCOMES_PER_ROOM} outcomes per room reached`);
  }

  const outcome = new RoomOutcome({
    roomId,
    type,
    summary: summary.trim().slice(0, 280),
    createdByNickname: nickname
  });

  await outcome.save();

  return {
    id: outcome._id.toString(),
    type: outcome.type,
    summary: outcome.summary,
    createdAt: outcome.createdAt
  };
};

const countOutcomesSince = async (since) => {
  return RoomOutcome.countDocuments({ createdAt: { $gte: since } });
};

const countRoomsWithOutcomesSince = async (since) => {
  const result = await RoomOutcome.distinct('roomId', { createdAt: { $gte: since } });
  return result.length;
};

const getOutcomeTypeCounts = async (since) => {
  const outcomes = await RoomOutcome.find({ createdAt: { $gte: since } })
    .select('type')
    .lean();

  const counts = { agreement: 0, open_question: 0, reflection: 0 };
  for (const o of outcomes) {
    if (counts[o.type] !== undefined) {
      counts[o.type]++;
    }
  }
  return counts;
};

module.exports = {
  listOutcomes,
  createOutcome,
  countOutcomesSince,
  countRoomsWithOutcomesSince,
  getOutcomeTypeCounts,
  MAX_OUTCOMES_PER_ROOM
};
