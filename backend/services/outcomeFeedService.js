const RoomOutcome = require('../models/RoomOutcome');
const Room = require('../models/Room');

const buildOutcomeProjection = (outcomeDoc, roomDoc) => {
  return {
    id: outcomeDoc._id.toString(),
    summary: outcomeDoc.summary,
    type: outcomeDoc.type,
    createdAt: outcomeDoc.createdAt,
    roomId: roomDoc ? roomDoc._id.toString() : null,
    roomTopic: roomDoc ? roomDoc.topic : null,
    roomActive: roomDoc ? !!roomDoc.active : false
  };
};

const fetchRoomsForOutcomes = async (outcomes) => {
  const roomIds = [...new Set(outcomes.map(o => o.roomId))];
  if (roomIds.length === 0) return {};

  const rooms = await Room.find({ _id: { $in: roomIds } })
    .select('_id topic active')
    .lean();

  const byId = {};
  for (const r of rooms) {
    byId[r._id.toString()] = r;
  }
  return byId;
};

const getOutcomes = async ({ limit = 20, offset = 0, types }) => {
  const pageLimit = Math.max(1, Math.min(limit, 100));
  const skip = Math.max(0, offset);

  const filter = {};
  if (types && Array.isArray(types) && types.length > 0) {
    filter.type = { $in: types };
  }

  const [outcomes, total] = await Promise.all([
    RoomOutcome.find(filter)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(pageLimit)
      .lean(),
    RoomOutcome.countDocuments(filter)
  ]);

  const roomsById = await fetchRoomsForOutcomes(outcomes);

  const projected = outcomes.map(o => buildOutcomeProjection(o, roomsById[o.roomId]));

  return {
    outcomes: projected,
    total
  };
};

const searchOutcomes = async ({ q, types, state, limit = 20, offset = 0 }) => {
  const pageLimit = Math.max(1, Math.min(limit, 100));
  const skip = Math.max(0, offset);

  const filter = {};
  if (types && Array.isArray(types) && types.length > 0) {
    filter.type = { $in: types };
  }

  if (q && typeof q === 'string' && q.trim().length > 0) {
    const regex = new RegExp(q.trim(), 'i');
    filter.$or = [
      { summary: regex }
    ];
  }

  const [outcomes, total] = await Promise.all([
    RoomOutcome.find(filter)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(pageLimit)
      .lean(),
    RoomOutcome.countDocuments(filter)
  ]);

  const roomsById = await fetchRoomsForOutcomes(outcomes);

  const projected = outcomes
    .map(o => {
      const room = roomsById[o.roomId];
      return buildOutcomeProjection(o, room);
    })
    .filter(item => {
      if (!state || state === 'any') return true;
      if (state === 'active') return item.roomActive === true;
      if (state === 'closed') return item.roomActive === false;
      return true;
    });

  return {
    outcomes: projected,
    total
  };
};

module.exports = {
  getOutcomes,
  searchOutcomes
};
