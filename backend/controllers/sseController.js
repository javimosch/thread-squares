// SSE client connections per room
const roomClients = {};

const addClient = (roomId, res) => {
  if (!roomClients[roomId]) {
    roomClients[roomId] = new Set();
  }
  roomClients[roomId].add(res);
};

const removeClient = (roomId, res) => {
  if (roomClients[roomId]) {
    roomClients[roomId].delete(res);
    if (roomClients[roomId].size === 0) {
      delete roomClients[roomId];
    }
  }
};

const broadcastToRoom = (roomId, data) => {
  const clients = roomClients[roomId];
  if (!clients) return;
  
  const message = `event: ${data.type}\ndata: ${JSON.stringify(data)}\n\n`;
  
  for (const client of clients) {
    try {
      client.write(message);
    } catch (error) {
      console.warn('Failed to send SSE message:', error.message);
      removeClient(roomId, client);
    }
  }
};

const streamRoom = (req, res) => {
  const { id } = req.params;
  
  // Set SSE headers
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.setHeader('X-Accel-Buffering', 'no');
  res.flushHeaders();
  
  // Send initial connection message
  res.write(`event: connected\ndata: ${JSON.stringify({ roomId: id })}\n\n`);
  
  // Add client to room
  addClient(id, res);
  
  // Keep-alive ping every 30 seconds
  const pingInterval = setInterval(() => {
    try {
      res.write(`event: ping\ndata: ${JSON.stringify({ time: Date.now() })}\n\n`);
    } catch (error) {
      clearInterval(pingInterval);
      removeClient(id, res);
    }
  }, 30000);
  
  // Cleanup on close
  req.on('close', () => {
    clearInterval(pingInterval);
    removeClient(id, res);
  });
};

const getClientCount = (roomId) => {
  return roomClients[roomId]?.size || 0;
};

module.exports = {
  streamRoom,
  broadcastToRoom,
  addClient,
  removeClient,
  getClientCount
};
