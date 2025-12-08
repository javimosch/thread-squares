const express = require('express');
const roomController = require('./controllers/roomController');
const messageController = require('./controllers/messageController');
const consensusController = require('./controllers/consensusController');
const feedbackController = require('./controllers/feedbackController');
const botController = require('./controllers/botController');
const feedController = require('./controllers/feedController');
const outcomeController = require('./controllers/outcomeController');
const outcomeFeedController = require('./controllers/outcomeFeedController');
const { streamRoom } = require('./controllers/sseController');

const router = express.Router();

// Feed routes
router.get('/feed', feedController.getPublicFeed);
router.get('/outcomes', outcomeFeedController.listOutcomes);
router.get('/outcomes/search', outcomeFeedController.searchOutcomes);

// Feedback routes
router.post('/feedback', feedbackController.createFeedback);

// Room routes
router.get('/rooms', roomController.listRooms);
router.get('/rooms/inactive', roomController.listInactiveRooms);
router.post('/rooms', roomController.createRoom);
router.get('/rooms/:id', roomController.getRoom);
router.get('/rooms/:id/meta', roomController.getRoomMeta);
router.post('/rooms/:id/join', roomController.joinRoom);
router.post('/rooms/:id/spectate', roomController.spectateRoom);
router.post('/rooms/:id/activate', roomController.activateParticipant);
router.post('/rooms/:id/leave', roomController.leaveRoom);

// Message routes
router.get('/rooms/:id/messages', messageController.getMessages);
router.post('/rooms/:id/messages', messageController.sendMessage);

// Consensus routes
router.get('/rooms/:id/consensus', consensusController.getConsensus);

// Outcome routes
router.get('/rooms/:id/outcomes', outcomeController.listOutcomes);
router.post('/rooms/:id/outcomes', outcomeController.createOutcome);

// Bot routes
router.get('/bots', botController.listBots);
router.get('/bots/:id', botController.getBot);
router.post('/rooms/:id/bots/assign', botController.assignBotsToRoom);
router.get('/rooms/:id/bots', botController.getBotsInRoom);

// SSE stream route
router.get('/rooms/:id/stream', streamRoom);

module.exports = router;
