const outcomeService = require('../services/outcomeService');
const roomService = require('../services/roomService');

const listOutcomes = async (req, res, next) => {
  try {
    const { id } = req.params;

    const outcomes = await outcomeService.listOutcomes(id);

    res.json({
      roomId: id,
      outcomes
    });
  } catch (error) {
    next(error);
  }
};

const createOutcome = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { type, summary } = req.body;

    // Validate type
    const validTypes = ['agreement', 'open_question', 'reflection'];
    if (!type || !validTypes.includes(type)) {
      return res.status(400).json({
        error: `Invalid type. Must be one of: ${validTypes.join(', ')}`
      });
    }

    // Validate summary
    if (!summary || typeof summary !== 'string' || summary.trim().length === 0) {
      return res.status(400).json({ error: 'Summary is required' });
    }

    if (summary.length > 280) {
      return res.status(400).json({ error: 'Summary must be 280 characters or less' });
    }

    // Get participant nickname if available (for internal tracking)
    const odId = req.cookies?.odId;
    let nickname = null;
    if (odId) {
      const participant = roomService.getParticipant(id, odId);
      if (participant) {
        nickname = participant.nickname;
      }
    }

    const outcome = await outcomeService.createOutcome(id, type, summary, nickname);

    res.status(201).json(outcome);
  } catch (error) {
    if (error.message === 'Room not found') {
      return res.status(404).json({ error: 'Room not found' });
    }
    if (error.message.includes('Maximum')) {
      return res.status(400).json({ error: error.message });
    }
    next(error);
  }
};

module.exports = {
  listOutcomes,
  createOutcome
};
