require('dotenv').config();

const express = require('express');
const cors = require('cors');
const path = require('path');
const fs = require('fs');
const connectDB = require('./config/db');
const routes = require('./routes');
const errorHandler = require('./middleware/errorHandler');
const { expireInactiveRooms, initializeParticipants } = require('./services/roomService');
const { startBotScheduler } = require('./services/botScheduler');
const { seedBots } = require('./services/botSeedService');

const app = express();
const PORT = process.env.PORT || 3000;
const UMAMI_SCRIPT = process.env.UMAMI_SCRIPT || '';//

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


// Helper to send HTML with optional Umami injection
const sendHtmlWithUmami = (res, relativePath) => {
  const filePath = path.join(__dirname, '../public', relativePath);

  // If no script configured, fall back to regular sendFile
  if (!UMAMI_SCRIPT) {
    return res.sendFile(filePath);
  }

  fs.readFile(filePath, 'utf8', (err, data) => {
    if (err) {
      // On error, fall back to sendFile so we at least serve the page
      return res.sendFile(filePath);
    }

    if (data.includes('</head>')) {
      const injected = data.replace('</head>', `${UMAMI_SCRIPT}\n</head>`);
      return res.type('html').send(injected);
    }

    // If no </head> tag, just send the original content
    console.log('No </head> tag found');
    return res.type('html').send(data);
  });
};

// API routes
app.use('/api', routes);

// Public views
app.get('/', (req, res) => {
  sendHtmlWithUmami(res, 'index.html');
});

app.get('/room', (req, res) => {
  sendHtmlWithUmami(res, 'room.html');
});

app.get('/room-summary', (req, res) => {
  sendHtmlWithUmami(res, 'room-summary.html');
});

app.get('/what', (req, res) => {
  sendHtmlWithUmami(res, 'what.html');
});

app.get('/why', (req, res) => {
  sendHtmlWithUmami(res, 'why.html');
});

app.get('/how', (req, res) => {
  sendHtmlWithUmami(res, 'how.html');
});

app.get('/manifesto', (req, res) => {
  sendHtmlWithUmami(res, 'manifesto.html');
});

app.use(express.static(path.join(__dirname, '../public')));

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
