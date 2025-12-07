const consensusService = require('../services/consensusService');
const roomService = require('../services/roomService');

const getConsensus = async (req, res, next) => {
  try {
    const { id } = req.params;
    
    const room = await roomService.getRoom(id);
    if (!room) {
      return res.status(404).json({ error: 'Room not found' });
    }
    
    const consensus = await consensusService.calculateConsensus(id);
    
    res.json(consensus);
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getConsensus
};
