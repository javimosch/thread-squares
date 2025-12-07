const express = require('express');
const roomController = require('./controllers/roomController');
const messageController = require('./controllers/messageController');
const consensusController = require('./controllers/consensusController');
const { streamRoom } = require('./controllers/sseController');

const router = express.Router();

// Room routes
router.get('/rooms', roomController.listRooms);
router.post('/rooms', roomController.createRoom);
router.get('/rooms/:id', roomController.getRoom);
router.post('/rooms/:id/join', roomController.joinRoom);
router.post('/rooms/:id/activate', roomController.activateParticipant);
router.post('/rooms/:id/leave', roomController.leaveRoom);

// Message routes
router.get('/rooms/:id/messages', messageController.getMessages);
router.post('/rooms/:id/messages', messageController.sendMessage);

// Consensus routes
router.get('/rooms/:id/consensus', consensusController.getConsensus);

// SSE stream route
router.get('/rooms/:id/stream', streamRoom);

module.exports = router;
