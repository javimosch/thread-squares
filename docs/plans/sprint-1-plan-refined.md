# Sprint 1 — Refined Implementation Plan

## Goal
Deliver a minimal, anonymous social platform POC with ephemeral rooms, real-time chat, and a live Consensus Map. Users join instantly without authentication, chat with random pseudonyms, and watch the collective mood/stance evolve visually.

---

## Technical Stack

| Layer | Technology |
|-------|------------|
| Frontend | Vue 3 CDN, Tailwind CDN, DaisyUI CDN |
| Backend | Node.js, Express |
| Database | MongoDB + Mongoose |
| Real-time | Server-Sent Events (SSE) |
| AI Sentiment | OpenRouter API via openai library |
| No build step | All frontend served as static HTML + ES modules |

---

## Project Structure

```
/thread-squares
├── backend/
│   ├── config/
│   │   └── db.js
│   ├── controllers/
│   │   ├── roomController.js
│   │   ├── messageController.js
│   │   └── consensusController.js
│   ├── models/
│   │   ├── Room.js
│   │   └── Message.js
│   ├── services/
│   │   ├── roomService.js
│   │   ├── messageService.js
│   │   ├── consensusService.js
│   │   ├── sentimentService.js
│   │   └── pseudonymService.js
│   ├── middleware/
│   │   └── errorHandler.js
│   ├── routes.js
│   └── server.js
├── public/
│   ├── index.html
│   ├── room.html
│   └── js/
│       ├── home.js
│       ├── room.js
│       └── consensusMap.js
├── .env.example
├── package.json
└── README.md
```

---

## Data Models

### Room (MongoDB)
```js
{
  _id: String,           // nanoid 6 chars
  topic: String,         // max 100 chars
  createdAt: Date,
  lastActivityAt: Date,
  active: Boolean,       // false = expired
  onlineCount: Number
}
```

### Message (MongoDB - last 100 per room)
```js
{
  _id: ObjectId,
  roomId: String,
  nickname: String,
  content: String,       // max 200 chars
  mood: String,          // curious | neutral | positive | negative
  stance: String,        // agree | neutral | disagree
  createdAt: Date
}
```

### Participant (in-memory only)
```js
{
  odId: {
    odId: {
      odId: String,
      nickname: String,
      mode: "spectator" | "participant",
      joinedAt: Date
    }
  }
}
```

---

## API Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/rooms` | List active rooms |
| POST | `/api/rooms` | Create room |
| GET | `/api/rooms/:id` | Get room details |
| POST | `/api/rooms/:id/join` | Join room (get nickname) |
| POST | `/api/rooms/:id/activate` | Switch to participant mode |
| POST | `/api/rooms/:id/messages` | Send message |
| GET | `/api/rooms/:id/messages` | Get recent messages |
| GET | `/api/rooms/:id/consensus` | Get consensus map data |
| GET | `/api/rooms/:id/stream` | SSE stream for real-time updates |

---

## Consensus Map Logic

### Coordinates
- **X-axis (Stance)**: disagree=-1, neutral=0, agree=+1
- **Y-axis (Mood)**: negative=-1, neutral=0, curious=+0.4, positive=+1

### Response Data
```js
{
  points: [{ x, y, user, messageId }],
  center: { x, y },           // average position
  tension: Number,            // 0-1 spread indicator
  distribution: {
    mood: { curious, neutral, positive, negative },
    stance: { agree, neutral, disagree }
  }
}
```

---

## Sentiment Analysis

### Primary: OpenRouter AI (via openai lib)
- Model: `openai/gpt-3.5-turbo` or similar
- Extract mood + stance from message text
- Fallback to rule-based if API fails or rate limited

### Fallback: Rule-based
```js
// Mood detection
positive: ["great", "love", "amazing", "👍", "😊", "❤️"]
negative: ["hate", "terrible", "awful", "👎", "😡", "😢"]
curious: ["?", "wondering", "curious", "🤔", "perhaps"]
neutral: default

// Stance detection
agree: ["agree", "yes", "definitely", "exactly", "+1"]
disagree: ["disagree", "no", "wrong", "never", "-1"]
neutral: default
```

---

## Real-time Updates (SSE)

### Event Types
```
event: message
data: { type: "message", payload: { ... } }

event: consensus
data: { type: "consensus", payload: { ... } }

event: user_joined
data: { type: "user_joined", payload: { nickname } }

event: user_left
data: { type: "user_left", payload: { nickname } }
```

---

## Room Lifecycle

1. **Creation**: Generate 6-char ID, set topic, initialize
2. **Active**: Track lastActivityAt on every message
3. **Expiration**: Cron every 60s checks rooms with no activity for 30min
4. **Cleanup**: Mark `active: false`, remove from memory

---

## Frontend Pages

### Home (`/`)
- List of active rooms with participant count
- Create room form (topic input)
- Join by room code
- Clean DaisyUI card-based layout

### Room (`/room.html?id=xxx`)
- Left: Chat messages (scrollable)
- Right: Consensus Map (canvas 400x400)
- Bottom: Message input (participant mode only)
- Top: Room topic + online count
- Spectator mode until user clicks "Join"

---

## Pseudonym Generation

Format: `[Adjective] [Noun]`

Adjectives: Blue, Red, Silver, Golden, Quiet, Swift, Bright, Dark, Wild, Calm  
Nouns: Sparrow, Wolf, River, Mountain, Pine, Oak, Fox, Owl, Bear, Eagle

Example: "Quiet Pine", "Swift Fox", "Golden Eagle"

---

## Implementation Order

1. **Project setup**: package.json, folder structure, .env.example
2. **Database**: MongoDB connection, models
3. **Services**: pseudonym, sentiment (rule-based + AI), room, message, consensus
4. **Controllers**: rooms, messages, consensus
5. **Routes**: Express router setup
6. **SSE**: Real-time stream endpoint
7. **Server**: Entry point with middleware
8. **Frontend**: Home page, Room page, Consensus Map canvas
9. **Lifecycle**: Room expiration cron
10. **Testing**: Manual verification

---

## Environment Variables

```env
PORT=3000
MONGODB_URI=mongodb://localhost:27017/thread-squares
OPENROUTER_API_KEY=your_key_here
OPENROUTER_BASE_URL=https://openrouter.ai/api/v1
AI_MODEL=openai/gpt-3.5-turbo
NODE_ENV=development
```

---

## Success Criteria

- [ ] User opens app → sees active rooms
- [ ] User creates room with topic
- [ ] User joins room → gets random pseudonym
- [ ] Spectator can view without participating
- [ ] Participant can send messages (max 200 chars)
- [ ] Messages appear in real-time for all users
- [ ] Consensus Map updates live with mood/stance dots
- [ ] Rooms expire after 30min inactivity
- [ ] Works after server restart (rooms persist in MongoDB)
- [ ] All files < 500 LOC
- [ ] `npm install && npm start` works immediately
