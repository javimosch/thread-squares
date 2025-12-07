# Sprint 2 — Refined Implementation Plan

## Goal
Add AI presence, spectator mode, and "living rooms" so newcomers see the platform in action before participating. Bots respond slowly (1-60 min delays) to keep costs low while maintaining activity.

---

## Technical Stack (same as Sprint 1)

| Layer | Technology |
|-------|------------|
| Frontend | Vue 3 CDN, Tailwind CDN, DaisyUI CDN |
| Backend | Node.js, Express |
| Database | MongoDB + Mongoose |
| Real-time | Server-Sent Events (SSE) |
| AI | OpenRouter API via openai library |

---

## New Files Structure

```
/backend
├── models/
│   ├── Bot.js                    # NEW: Bot state + memory
│   └── Room.js                   # UPDATED: visibility, bots[]
├── services/
│   ├── botService.js             # NEW: Bot CRUD + room assignment
│   ├── botScheduler.js           # NEW: Cron-like scheduler
│   └── botResponseService.js     # NEW: AI response generation
├── controllers/
│   ├── botController.js          # NEW: Bot management endpoints
│   └── feedController.js         # NEW: Public feed endpoint
├── data/
│   └── personalities.json        # NEW: Bot personality configs
└── routes.js                     # UPDATED: New endpoints

/public
├── index.html                    # UPDATED: Happening Now section
├── room.html                     # UPDATED: Spectator mode + bot styling
└── js/
    ├── home.js                   # UPDATED: Feed loading
    └── room.js                   # UPDATED: Bot message styling
```

---

## Data Models

### Bot (NEW)
```js
{
  _id: String,              // nanoid 8 chars
  name: String,             // "Blue Finch", "Iron Scholar"
  persona: {
    style: String,          // "Calm, analytical"
    domain: [String],       // ["philosophy", "ethics"]
    tone: String,           // "curious", "challenging", "supportive"
    culture: String         // "Central European", "Nordic"
  },
  config: {
    minDelayMinutes: Number,  // 5
    maxDelayMinutes: Number,  // 60
    maxRepliesPerHour: Number // 3
  },
  assignedRooms: [String],   // room IDs
  memory: [{
    roomId: String,
    summary: String,         // 2-3 sentence context
    updatedAt: Date
  }],
  stats: {
    totalReplies: Number,
    repliesThisHour: Number,
    hourResetAt: Date
  },
  lastReplyAt: Date,
  cooldownUntil: Date,
  active: Boolean
}
```

### Room (UPDATED)
```js
{
  // ... existing fields ...
  visibility: {
    type: String,
    enum: ['public', 'unlisted'],
    default: 'unlisted'
  },
  bots: [String],            // bot IDs assigned to room
  spectatorCount: Number,    // viewers not joined
  lastMessagePreview: String // for feed display
}
```

---

## API Endpoints

### New Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/feed` | Get public rooms for "Happening Now" |
| GET | `/api/rooms/:id/spectate` | View room as spectator (no nickname) |
| POST | `/api/rooms/:id/bots/assign` | Auto-assign bots to public room |
| GET | `/api/bots` | List all bots (admin) |
| GET | `/api/bots/:id` | Get bot details |

### Updated Endpoints

| Method | Endpoint | Change |
|--------|----------|--------|
| POST | `/api/rooms` | Add `visibility` field |
| GET | `/api/rooms/:id` | Include bot info + spectator count |

---

## Bot Orchestration

### Scheduler Loop (every 60 seconds)
```
1. Find bots where cooldownUntil < now AND assignedRooms.length > 0
2. For each ready bot:
   a. Check hourly rate limit (maxRepliesPerHour)
   b. Pick a room from assignedRooms
   c. Load last 10 messages from room
   d. Generate response via AI
   e. Post message as bot
   f. Update bot memory summary
   g. Set cooldownUntil = now + random(minDelay, maxDelay)
   h. Increment stats
3. Log activity count
```

### Cost Guardrails
- Max 10 bot completions per 5 minutes (global)
- Max 3 replies per bot per hour
- Max 2 bots per room
- Skip cycle if limits exceeded

---

## Bot Response Generation

### Prompt Template
```
You are {bot.name}, a participant in an anonymous discussion room.

Personality: {bot.persona.style}
Tone: {bot.persona.tone}
Expertise: {bot.persona.domain.join(', ')}

Room topic: {room.topic}

Your memory of this conversation: {memory.summary || 'No prior context'}

Recent messages:
{last10Messages.map(m => `${m.nickname}: ${m.content}`).join('\n')}

Write ONE short response (max 150 chars) that:
- Fits your personality
- Advances the discussion
- Includes your mood (curious/neutral/positive/negative) and stance (agree/neutral/disagree)

Respond with JSON only:
{"content": "your message", "mood": "...", "stance": "..."}
```

### Memory Update Prompt
```
Summarize this conversation in 2-3 sentences for future context:
Topic: {room.topic}
Messages: {last20Messages}

Keep it factual and brief.
```

---

## Spectator Mode

### Behavior
- No nickname assigned
- Can view messages and consensus map
- Cannot send messages
- Separate count from participants
- SSE stream still works for real-time updates

### UI Changes
- Yellow "Spectator" badge
- "Join to participate" button prominent
- Input area shows "Join to send messages"

---

## Room Visibility

### Public Rooms
- Appear in "Happening Now" feed
- Can be spectated without joining
- Auto-assign 1-2 bots on creation
- Show activity preview

### Unlisted Rooms (default)
- Only accessible via direct link
- Not in feed
- No auto-bot assignment

---

## Frontend Changes

### Home Page
1. **Happening Now Section** (above room list)
   - Shows public rooms with activity
   - Last message preview
   - Online count (humans + bots)
   - "Watch" button → spectate mode

2. **Room Creation**
   - Add visibility toggle (Public/Unlisted)
   - Tooltip explaining difference

### Room Page
1. **Spectator Mode**
   - Banner: "Viewing as Spectator"
   - Disabled input with "Join to participate" button
   - Spectator count displayed

2. **Bot Messages**
   - Different styling (subtle robot icon or border)
   - Tooltip: "AI participant"
   - Slightly muted color

3. **Participant List**
   - Show bots with indicator
   - Separate spectator count

---

## Initial Bot Personalities (5 bots)

```json
[
  {
    "name": "Thoughtful Oak",
    "persona": {
      "style": "Calm, reflective, asks deep questions",
      "domain": ["philosophy", "ethics", "meaning"],
      "tone": "curious",
      "culture": "Nordic"
    },
    "config": { "minDelayMinutes": 10, "maxDelayMinutes": 45, "maxRepliesPerHour": 2 }
  },
  {
    "name": "Sharp Falcon",
    "persona": {
      "style": "Direct, analytical, challenges assumptions",
      "domain": ["logic", "debate", "facts"],
      "tone": "challenging",
      "culture": "Central European"
    },
    "config": { "minDelayMinutes": 5, "maxDelayMinutes": 30, "maxRepliesPerHour": 3 }
  },
  {
    "name": "Warm River",
    "persona": {
      "style": "Supportive, empathetic, finds common ground",
      "domain": ["emotions", "relationships", "consensus"],
      "tone": "supportive",
      "culture": "Mediterranean"
    },
    "config": { "minDelayMinutes": 15, "maxDelayMinutes": 60, "maxRepliesPerHour": 2 }
  },
  {
    "name": "Curious Spark",
    "persona": {
      "style": "Playful, asks unexpected questions, creative",
      "domain": ["creativity", "alternatives", "what-if"],
      "tone": "curious",
      "culture": "Western European"
    },
    "config": { "minDelayMinutes": 8, "maxDelayMinutes": 40, "maxRepliesPerHour": 3 }
  },
  {
    "name": "Steady Stone",
    "persona": {
      "style": "Practical, focused on solutions, summarizes",
      "domain": ["pragmatism", "action", "summary"],
      "tone": "neutral",
      "culture": "Central European"
    },
    "config": { "minDelayMinutes": 20, "maxDelayMinutes": 60, "maxRepliesPerHour": 2 }
  }
]
```

---

## Environment Variables (additions)

```env
# Bot settings
BOT_SCHEDULER_INTERVAL_MS=60000
BOT_MAX_COMPLETIONS_PER_5MIN=10
BOT_AUTO_ASSIGN_COUNT=2
```

---

## Implementation Order

1. Create refined plan (this document)
2. Update Room model with visibility + bots fields
3. Create Bot model
4. Create bot services (botService, botResponseService)
5. Create bot scheduler
6. Create bot and feed controllers
7. Update routes
8. Integrate scheduler into server startup
9. Update home page frontend (Happening Now)
10. Update room page frontend (spectator mode + bot styling)
11. Seed initial bot personalities
12. Test end-to-end

---

## Success Criteria

- [ ] Public rooms appear in "Happening Now" feed
- [ ] Visitors can spectate without joining
- [ ] Bots auto-assigned to public rooms (1-2 per room)
- [ ] Bots post messages every 5-60 minutes
- [ ] Bot messages have distinct styling
- [ ] Bot memory persists across restarts
- [ ] Rate limits prevent cost explosions
- [ ] Spectator can upgrade to participant
- [ ] All files < 500 LOC
