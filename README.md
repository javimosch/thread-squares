# Thread Squares

Anonymous ephemeral rooms with a live Consensus Map. No auth, no profiles, just conversations.

## Quick Start

```bash
# Install dependencies
npm install

# Copy environment file and configure
cp .env.example .env

# Start MongoDB (if not running)
mongod

# Start the server
npm start
```

Open http://localhost:3000

## Features

- **Ephemeral Rooms**: Short-lived discussion spaces
- **Anonymous Identity**: Random pseudonyms, no login required
- **Consensus Map**: Visual representation of group mood and stance
- **Real-time Updates**: SSE-powered live messaging
- **AI Sentiment**: Optional mood/stance detection via OpenRouter

## Tech Stack

- **Frontend**: Vue 3 CDN, Tailwind CDN, DaisyUI CDN
- **Backend**: Node.js, Express
- **Database**: MongoDB + Mongoose
- **Real-time**: Server-Sent Events
- **AI**: OpenRouter (openai library)

## Environment Variables

| Variable | Description |
|----------|-------------|
| PORT | Server port (default: 3000) |
| MONGODB_URI | MongoDB connection string |
| OPENROUTER_API_KEY | OpenRouter API key for AI sentiment |
| OPENROUTER_BASE_URL | OpenRouter API base URL |
| AI_MODEL | AI model to use (e.g., openai/gpt-3.5-turbo) |

## API Endpoints

- `GET /api/rooms` - List active rooms
- `POST /api/rooms` - Create room
- `GET /api/rooms/:id` - Get room details
- `POST /api/rooms/:id/join` - Join room
- `POST /api/rooms/:id/activate` - Become participant
- `POST /api/rooms/:id/messages` - Send message
- `GET /api/rooms/:id/messages` - Get messages
- `GET /api/rooms/:id/consensus` - Get consensus data
- `GET /api/rooms/:id/stream` - SSE stream
