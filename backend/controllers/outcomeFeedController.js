const outcomeFeedService = require('../services/outcomeFeedService');

const parseTypes = (typesParam) => {
  if (!typesParam) return null;
  const parts = typesParam.split(',').map(t => t.trim()).filter(Boolean);
  const allowed = ['agreement', 'open_question', 'reflection'];
  const filtered = parts.filter(t => allowed.includes(t));
  return filtered.length > 0 ? filtered : null;
};

const listOutcomes = async (req, res, next) => {
  try {
    const limit = parseInt(req.query.limit, 10) || 20;
    const offset = parseInt(req.query.offset, 10) || 0;
    const types = parseTypes(req.query.types);

    const { outcomes, total } = await outcomeFeedService.getOutcomes({
      limit,
      offset,
      types
    });

    res.json({
      outcomes,
      total,
      hasMore: offset + outcomes.length < total
    });
  } catch (error) {
    next(error);
  }
};

const searchOutcomes = async (req, res, next) => {
  try {
    const limit = parseInt(req.query.limit, 10) || 20;
    const offset = parseInt(req.query.offset, 10) || 0;
    const q = req.query.q || '';
    const types = parseTypes(req.query.types);
    const state = req.query.state || 'any';

    const { outcomes, total } = await outcomeFeedService.searchOutcomes({
      q,
      types,
      state,
      limit,
      offset
    });

    res.json({
      outcomes,
      total,
      hasMore: offset + outcomes.length < total
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  listOutcomes,
  searchOutcomes
};
