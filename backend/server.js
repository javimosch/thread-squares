require('dotenv').config();

const express = require('express');
const cors = require('cors');
const path = require('path');
const connectDB = require('./config/db');
const routes = require('./routes');
const errorHandler = require('./middleware/errorHandler');
const { expireInactiveRooms, initializeParticipants } = require('./services/roomService');
const { startBotScheduler } = require('./services/botScheduler');
const { seedBots } = require('./services/botSeedService');

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Simple cookie parser
app.use((req, res, next) => {
  const cookies = {};
  const cookieHeader = req.headers.cookie;
  if (cookieHeader) {
    cookieHeader.split(';').forEach(cookie => {
      const [name, value] = cookie.split('=').map(c => c.trim());
      cookies[name] = value;
    });
  }
  req.cookies = cookies;
  next();
});

// Serve static files
app.use(express.static(path.join(__dirname, '../public')));

// API routes
app.use('/api', routes);

// Public views
app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, '../public/index.html'));
});

app.get('/room', (req, res) => {
  res.sendFile(path.join(__dirname, '../public/room.html'));
});

app.get('/room-summary', (req, res) => {
  res.sendFile(path.join(__dirname, '../public/room-summary.html'));
});

app.get('/what', (req, res) => {
  res.sendFile(path.join(__dirname, '../public/what.html'));
});

app.get('/why', (req, res) => {
  res.sendFile(path.join(__dirname, '../public/why.html'));
});

app.get('/how', (req, res) => {
  res.sendFile(path.join(__dirname, '../public/how.html'));
});

app.get('/manifesto', (req, res) => {
  res.sendFile(path.join(__dirname, '../public/manifesto.html'));
});

// Error handler
app.use(errorHandler);

// Room expiration cron (every 60 seconds)
const startExpirationCron = () => {
  setInterval(async () => {
    try {
      const expired = await expireInactiveRooms(30);
      if (expired > 0) {
        console.log(`Expired ${expired} inactive rooms`);
      }
    } catch (error) {
      console.error('Room expiration error:', error.message);
    }
  }, 60 * 1000);
};

// Start server
const start = async () => {
  try {
    await connectDB();
    await initializeParticipants();
    await seedBots();
    startExpirationCron();
    startBotScheduler();
    
    app.listen(PORT, () => {
      console.log(`Server running on http://localhost:${PORT}`);
    });
  } catch (error) {
    console.error('Failed to start server:', error.message);
    process.exit(1);
  }
};

start();
