Below is a **complete, production-ready Sprint 1 Specification** — written clearly, modularly, and implementable **with your exact stack constraints**:

* Tailwind CDN
* DaisyUI CDN
* Vue 3 CDN (no build step)
* Node.js
* Express controllers
* Mongo + Mongoose
* Files < 500 LOC
* Fully mockable services
* Modular architecture

This doc is ready for implementation, testing, and onboarding collaborators.

---

# **📦 Sprint 1 — Full Specification (POC)**

**Goal:** Deliver a minimal but compelling vertical slice of the platform:
Users can **enter a room anonymously**, **see messages**, **post messages**, and watch a **live Consensus Map** update in real time.

This Sprint is intentionally small, sharp, and coherent.
It proves the essence of the product.

---

# **1. Core Concepts**

## **1.1 Ephemeral Rooms**

* Each room is short-lived (30–120 min).
* Rooms disappear when idle > X minutes.
* Rooms store:

  * topic title
  * creation timestamp
  * participants (in memory only)
  * last-activity timestamp

Persistent storage is **Mongo only for room metadata**:

* room id
* topic
* created_at
* deleted_at (optional)

**Messages are NOT stored in Mongo.**
Only retained in RAM for cost, simplicity, and privacy.

---

## **1.2 Anonymous Participants**

* No login, no identity required.
* A user receives a random pseudonym on join:

  * “Blue Sparrow”
  * “Quiet Pine”
  * “Cobalt River”
* Pseudonym lives only during their session.

---

## **1.3 Message Model (in-memory)**

Each message contains:

* pseudonym
* timestamp
* text (max 200 chars)
* sentiment (mood) → { neutral, positive, negative, curious }
* stance → { agree, neutral, disagree }

Sentiment + stance extracted by small rule-based heuristics (no LLM):

* emoji patterns
* common sentiment keywords
* fallback neutral

Example:
`"I think it's fine 🤔"` → stance: neutral, mood: curious

AI sentiment is **optional**; rule-based is required.

---

# **2. System Architecture**

```
/backend
  /controllers
  /services
  /routes.js
  /models
  /config

/frontend
  /views
  /scripts
  /components
```

* All **controllers**: ≤ 150 LOC
* All **services**: ≤ 200 LOC
* Keep server.js slim (< 100 LOC)

---

# **3. Features Delivered in Sprint 1**

# **3.1 Rooms**

### **3.1.1 Create Room (system generated, no user action)**

* Endpoint: `POST /rooms`
* No auth
* Body:

```json
{
  "topic": "Should cities ban cars in downtown?"
}
```

* Controller validates text
* Service creates Mongo document
* Memory store initializes:

  * participants = {}
  * messages = []
* Returns:

```json
{
  "roomId": "abc123",
  "topic": "Should cities ban cars in downtown?"
}
```

### **3.1.2 Get Active Rooms**

* Endpoint: `GET /rooms`
* Returns:

```json
[
  { "id": "abc123", "topic": "...", "activeUsers": 3 }
]
```

---

# **3.2 Joining a Room**

### **3.2.1 Join (Spectator Mode)**

* Endpoint: `POST /rooms/:id/join`
* Generates pseudonym if not provided by cookie.
* Adds user to room memory store.

Returns:

```json
{
  "username": "Blue Lion",
  "mode": "spectator"
}
```

### **3.2.2 Switch to Participant Mode**

* Endpoint: `POST /rooms/:id/activate`
* Moves from spectator → participant

---

# **3.3 Message System**

### **3.3.1 Send Message**

* Endpoint: `POST /rooms/:id/messages`
* Body:

```json
{
  "text": "I disagree, it's too restrictive"
}
```

* Backend extracts:

  * sentiment
  * stance
* Message is pushed to in-memory list.
* Max 100 messages retained per room.

### **3.3.2 Get Message Stream (Realtime)**

Two options depending on simplicity preference:

### Option A — Server-Sent Events (recommended)

* Route: `GET /rooms/:id/stream`
* Pushes:

```json
{
  "type": "message",
  "payload": { ... }
}
```

and consensus updates.

### Option B — Polling (failsafe)

* Route: `GET /rooms/:id/messages?after=timestamp`

---

# **4. Consensus Map**

## **4.1 Purpose**

Visually show:

* distribution of stances
* distribution of moods
* how the group evolves over time

This is the differentiator.

---

## **4.2 Coordinates**

We map each message into a 2D point:

### X = stance

* disagree = -1
* neutral = 0
* agree = +1

### Y = mood

* negative = -1
* neutral = 0
* curious = +0.4
* positive = +1

---

## **4.3 Consensus Map API**

### **4.3.1 Single Room Map**

`GET /rooms/:id/consensus`

Returns:

```json
{
  "points": [
    { "x": 1, "y": 0.4, "user": "Blue Sparrow" }
  ],
  "center": { "x": 0.2, "y": -0.1 },
  "tension": 0.4
}
```

### **4.3.2 Realtime Updates**

SSE stream:

```
event: consensus
data: { ... }
```

---

# **5. Frontend (Vue 3 CDN)**

## **5.1 Views**

* `/views/index.html` — list of rooms
* `/views/room.html` — chat + map

Both use:

* Tailwind CDN
* DaisyUI CDN
* Vue 3 CDN
* A single `<script type="module">` per page

---

## **5.2 Components**

### **RoomList**

* Fetches rooms
* Click → goes to room

### **ChatBox**

* Input textarea
* Sends messages
* Shows messages live

### **ConsensusMap**

* 300x300 canvas
* Draws points + center
* Animates updates

---

# **6. Room Lifecycle**

State lives in memory:

```js
{
  roomId: {
    participants: { userId: { username, mode } },
    messages: [],
    lastActivity: timestamp
  }
}
```

### Expire Logic

* Cron every minute
* If no activity in 30 min → delete room from memory
* Mark as deleted in Mongo

---

# **7. Testing**

## **7.1 Unit Tests**

Controllers:

* Validate input
* Mock service responses
* Expect HTTP codes

Services:

* Pseudonym generator
* Sentiment extractor
* Stance extractor
* Consensus calculator

## **7.2 Integration Tests**

* Room creation → join → message → consensus
* Ensure expiration works

---

# **8. Non-Functional Requirements**

### **8.1 Performance**

* Single-instance Node OK
* All operations in-memory, O(1) or O(n messages)

### **8.2 Security**

* No auth → no PII
* Cookie ID only contains a random UUID

### **8.3 Privacy**

* No logs of messages
* Map only displays aggregated intent

---

# **9. Done Criteria**

Sprint 1 is DONE when:

1. Users can open link → instantly see active rooms
2. They can join as spectator → messages load instantly
3. They can become participants and post
4. Consensus Map updates live as messages appear
5. Rooms expire cleanly
6. App has minimal styling with Tailwind + DaisyUI
7. Codebase follows your modular approach + LOC limits
8. Anyone can clone → `npm install` → `node server.js` → works

---

# **If you want next**

I can generate:

* Folder structure
* Backend skeleton (controllers, services, models)
* Vue CDN components
* Consensus map math module
* API contract file
* Mock data generator
* Deployment script

Just tell me **which parts** you want produced.

Below is a **complete, production-ready Sprint 1 spec** updated to guarantee **persistent rooms + consensus maps** even across server restarts or deployments.
Matches your stack, modularity limits, file-size constraints, and POC goals.

---

# ✅ **Sprint 1 — Full Specification (POC)**

### **Goal:**

Launch a minimal, working, anonymous, no-auth social platform with:

* **Ephemeral-but-persistent rooms** (live as long as people are inside, but not deleted on restart)
* **Anonymous identities**
* **Room creation + joining**
* **Consensus Map** that updates in real-time
* **Persistent backend using MongoDB**
* **Simple frontend: Tailwind CDN + DaisyUI CDN + Vue3 CDN**
* **Server: Node.js with controllers, modular files, <500 LOC per file**

This Sprint 1 produces a **real, usable product** that early testers can use **immediately**.

---

# 🧩 **1. High-Level Architecture**

### **Frontend**

* Served statically from Node.js /public
* Built with:

  * **Tailwind CDN**
  * **DaisyUI CDN**
  * **Vue 3 CDN** (composition API only, no build step)
* Minimal pages:

  1. **Home** – Create / Join room
  2. **Room** – Anonymous chat + consensus map

### **Backend**

* Node.js + Express
* Strict modularity:

  * `controllers/rooms.js`
  * `controllers/messages.js`
  * `controllers/consensus.js`
  * `models/Room.js`
  * `models/Message.js`
  * `models/Consensus.js`
  * `services/roomService.js`
  * `services/consensusService.js`
* **WebSocket layer** for live updates (Socket.io recommended)
* **MongoDB** with **Mongoose**
* **Everything persists** (rooms, participants, consensus values, last activity timestamp)

### **Persistence Rules**

Rooms are “ephemeral,” but **only if inactive**:

| Trigger              | Result                                                 |
| -------------------- | ------------------------------------------------------ |
| 0 users for 2 hours  | Room marked `inactive: true`, kept in DB for analytics |
| 0 users for 24 hours | Auto-clean (hard delete)                               |
| Server restart       | Rooms come back with full state intact                 |

---

# 🔐 **2. Anonymous Identity Rules (Sprint 1)**

No auth. No login.
Identity = **Room-local nickname only**.

On join:

* Assign random name such as:

  * “Lime Rhino”, “Coral Owl”, “Frozen Pine”
* Store in DB:

```json
{
  "roomId": "...",
  "nickname": "Lime Rhino",
  "joinedAt": "..."
}
```

Not globally unique. Not traceable.

---

# 🛠 **3. Sprint 1 Features**

## **3.1 Room Lifecycle**

### **Create Room**

Input:

* Optional topic (text)
* Optional tags
  Backend generates:
* `roomId` (UUID or 6-char nanoid)
* `createdAt`
* `lastActivityAt`
* `active: true`

### **Join Room**

* User receives anonymous nickname
* Room increments `onlineCount`
* Server pushes updated online count to everyone

### **Leave Room**

* `onlineCount--`
* Update `lastActivityAt`
* If `onlineCount === 0`, the "room death timer" begins.

---

## **3.2 Chat System (Basic)**

* Simple text messages
* Stored in MongoDB (limit to last 50 messages)
* Broadcast in real-time via WebSockets

Message schema:

```js
{
  roomId: String,
  nickname: String,
  content: String,
  createdAt: Date
}
```

---

## **3.3 Consensus Map (Core Feature)**

A lightweight, visual map where users express:

* **Agreement**
* **Opposition**
* **Uncertainty**
* **Questions**
* **Proposals**

Each entry:

```json
{
  "roomId": "...",
  "id": "auto",
  "text": "We should focus on EU privacy.",
  "votes": {
    "up": 3,
    "down": 1,
    "neutral": 2
  },
  "createdAt": "...",
  "createdBy": "Coral Owl"
}
```

**Real-time updates** via WebSocket.
**Persisted** so users returning later see history.

Consensus Map is a room’s **memory**.

---

## **3.4 Server Restart Safety**

At server startup:

### 1. Load All Rooms

```js
const rooms = await Room.find({ active: true })
```

### 2. Reconnect WS State

* Socket.io sets up namespaces per room
* Active rooms become immediately available again

### 3. No loss of:

* Messages
* Consensus items
* Votes
* Room metadata
* Participants list (except clients reconnect)

---

# 🧪 **4. Sprint 1 Scope (Release-Ready)**

### ✔️ Anonymous identity

### ✔️ Create / Join room

### ✔️ Room persistence (survives restart)

### ✔️ Chat system (basic)

### ✔️ Consensus map (mutable, persistent, real-time)

### ✔️ Real-time updates

### ✔️ UI with Vue3 CDN + Tailwind CDN

### ✔️ <500 LOC per backend file

### ✔️ Modular controllers + services

### ✔️ Auto-clean after inactivity

### ✔️ Deployment-ready POC (Railway / Render / Coolify)

---

# 📦 **5. Data Models**

## **Room Model**

```js
{
  _id: String,
  topic: String,
  tags: [String],
  active: Boolean,
  createdAt: Date,
  lastActivityAt: Date,
  onlineCount: Number
}
```

## **Consensus Item Model**

```js
{
  _id: String,
  roomId: String,
  text: String,
  createdBy: String,
  votes: {
    up: Number,
    down: Number,
    neutral: Number
  },
  createdAt: Date
}
```

## **Message Model**

```js
{
  roomId: String,
  nickname: String,
  content: String,
  createdAt: Date
}
```

---

# 🧭 **6. API Endpoints**

### **POST /rooms**

Create a room.

### **POST /rooms/:id/join**

Generate nickname & join.

### **GET /rooms/:id**

Load room data + last 50 messages + consensus map.

### **POST /rooms/:id/messages**

Send message.

### **POST /rooms/:id/consensus**

Add consensus entry.

### **POST /rooms/:id/consensus/:cid/vote**

Vote on consensus item.

---

# 🎨 **7. UI Screens**

## **Home**

* Input: topic
* Button: Create room
* Input: room code
* Button: Join room
* Help card explaining concept

## **Room**

Left column:

* Chat
  Right column:
* Consensus map (interactive board)
  Top:
* Topic
* Online users
  Bottom:
* Text input

---

# 🔥 **8. Sprint 2 Preview (from your idea)**

**AI Bot Spectators**
Each room can spawn:

* 2 AI bots
* They reply every 1–60 minutes
* Chat publicly so new users can “observe the platform in action”
* Personality files using JSON

But this is NOT part of Sprint 1.

---

# 🧱 **9. Sprint 1 Success Criteria**

A user should be able to:

### 1. Land on the homepage

### 2. Create a room

### 3. Share the room ID with a friend

### 4. Both join anonymously

### 5. Chat

### 6. Add consensus entries

### 7. Vote

### 8. Refresh or reconnect without losing anything

### 9. Return the next day (if not expired)

This is your minimal viable "new social platform."

---

If you want, I can now produce:
👉 **File structure**
👉 **Example backend code**
👉 **Vue3 CDN UI skeleton**
👉 **Room WebSocket logic**

Just tell me which one you want next.
