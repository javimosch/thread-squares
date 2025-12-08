const Room = require('../models/Room');
const Message = require('../models/Message');

const getPlatformStats = async () => {
  const now = new Date();
  const last24h = new Date(now.getTime() - 24 * 60 * 60 * 1000);

  const [
    activeRooms,
    roomsLast24h,
    messagesLast24h,
    activeRoomDocs
  ] = await Promise.all([
    Room.countDocuments({ active: true }),
    Room.countDocuments({ createdAt: { $gte: last24h } }),
    Message.countDocuments({ createdAt: { $gte: last24h } }),
    Room.find({ active: true }).select('onlineCount spectatorCount').lean()
  ]);

  const onlineNow = activeRoomDocs.reduce((sum, r) => {
    const online = typeof r.onlineCount === 'number' ? r.onlineCount : 0;
    const spectators = typeof r.spectatorCount === 'number' ? r.spectatorCount : 0;
    return sum + online + spectators;
  }, 0);

  return {
    activeRooms,
    roomsLast24h,
    messagesLast24h,
    onlineNow
  };
};

module.exports = {
  getPlatformStats
};
