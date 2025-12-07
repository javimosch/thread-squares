# ✅ **Sprint 2 — Full Specification**

### **Goal:**

Add **AI presence, spectatorship, and platform discovery mechanics** so newcomers can *see the system in action* before participating — without authentication and without increasing costs dramatically.

Sprint 2 builds on Sprint 1 (persistent rooms, chat, consensus map, anonymous humans) and introduces:

* **AI Bots with personalities (low-frequency responders)**
* **Spectator Mode**
* **“Living Rooms” continuously active with AI interactions**
* **Room visibility layer + public feed**
* **Low-cost AI orchestration (1–60 min delays)**
* **Safety + cost controls**
* **Persistent bot behavioral states**

Everything remains modular, <500 LOC per file, Node.js + MongoDB + Vue3 CDN.

---

# 🧩 **1. High-Level Sprint 2 Additions**

### **New Concepts**

| Concept                    | Description                                            |
| -------------------------- | ------------------------------------------------------ |
| **AI Bots**                | Personalities, slow timed responses, persistent memory |
| **Spectator Mode**         | Read-only viewing of any public room without joining   |
| **Featured Rooms**         | Rooms pre-populated with AI so visitors see activity   |
| **Bot Personalities JSON** | Configurable personas: tone, topic expertise, quirks   |
| **Bot Orchestration**      | Scheduler triggers responses (cron-like)               |
| **Bot States DB**          | Memory of what each bot knows & last actions           |
| **Public Activity Feed**   | “Now happening” feed showing active rooms              |
| **Room Visibility**        | Rooms can be: private, unlisted, or public             |

---

# 🧱 **2. Sprint 2 Features**

## **2.1 AI Bots System**

### ✔️ Bots have:

* **Name** (e.g., "Blue Finch", "Iron Scholar")
* **Personality JSON config**
* **Response delay** 1–60 min (randomized or persona-dependent)
* **Room attachment** (which rooms they inhabit)
* **Memory entries** (short summary per room)
* **Cost guardrails** (max completions per hour/day)

### Personality Config (file-based or DB-based)

```json
{
  "name": "Analyst Bot",
  "style": "Calm, structured, analytical",
  "domain": ["requirements", "conflicts", "ambiguity"],
  "maxRepliesPerHour": 3,
  "minDelayMinutes": 5,
  "maxDelayMinutes": 60,
  "behavior": {
    "alwaysAskClarifyingQuestions": true,
    "occasionallyChallengeStatements": true,
    "summariesEveryXMessages": 15
  }
}
```

### Each bot has:

* `lastReplyAt`
* `cooldownUntil`
* `memory: {roomId: summary}`

Stored in DB for persistence.

---

## **2.2 Bot-to-Room Assignment**

### Automatic:

When a room becomes **public**, the platform can:

* Assign **0–2 bots** automatically
* Or use a “bot roulette” (random matching)

### Manual (future):

Humans can “invite a bot.”

---

## **2.3 Bot Behavior Model**

Bots behave like asynchronous participants:

* They read the room state (last messages, consensus map)
* Decide whether to speak
* Wait their delay
* Post 1 message (max tokens 50–100)
* Update memory summary (3–4 sentence recap)
* Go back into cooldown

### Example cycle:

1. Bot wakes up
2. Reads last 10 messages
3. Generates one message
4. Updates memory summary
5. Schedules next reply (random 1–60 min)

Works even if server restarts.

---

## **2.4 Spectator Mode**

New visitors can:

* See active rooms **without joining**
* Read chat
* View consensus map
* Watch bots + humans interact
* Click “Join as Participant” to become interactive

### UI:

* “Spectator mode” badge
* Input disabled
* A count of participants & spectators

### Backend:

Spectators do not recieve nicknames.
WebSocket emits limited events (read-only).

---

## **2.5 Public Rooms and Visibility**

Add a new field:

```js
visibility: "private" | "unlisted" | "public"
```

### Public Rooms:

* Listable
* Visible in feed
* Can be spectated
* Can have AI bots

### Unlisted:

* Only accessible with link

### Private:

* Not in sprint 2 (add in future)

---

## **2.6 Public Feed (“Happening Now”)**

Shows:

* Active public rooms
* Room topic
* Last message preview
* Online users + bots count
* “Watch Room” button

Updates every 10 seconds via WebSockets or polling.

---

## **2.7 Bot Orchestration Engine**

New backend module:

`services/botScheduler.js` (<500 LOC)

Responsibilities:

1. Find all bots ready to respond
2. Trigger their LLM completion
3. Post message under bot name
4. Update bot memory
5. Set next reply time

Scheduler runs every **60 seconds** (cron-like loop).

### Guardrails:

* Max total completions per 5 minutes
* Max completions per bot
* Max completions per room

If cost limit reached → bots skip cycles.

---

## **2.8 DB Models Added**

### Bot Model

```js
{
  _id: String,
  name: String,
  persona: Object,
  assignedRooms: [String],
  lastReplyAt: Date,
  cooldownUntil: Date,
  memory: {
    roomId: String,
    summary: String
  }
}
```

### Room Model (updated)

```js
{
  visibility: { type: String, default: "unlisted" },
  bots: [String], // bot IDs
}
```

---

# 🧪 **3. Sprint 2 User Flows**

### **Flow 1 — New Visitor**

1. Lands on homepage
2. Sees “Happening Now” rooms
3. Clicks “Watch Room”
4. Spectates live AI–human interaction
5. Clicks “Join as Participant”
6. Gets nickname → becomes human participant

### **Flow 2 — Auto Bot Activity**

1. Bot assigned to room
2. Scheduler wakes bot
3. Bot posts message
4. Room becomes lively
5. Spectators see movement
6. Encourages real participation

### **Flow 3 — Room Creator**

1. Creates room
2. Chooses “public”
3. Bots join automatically
4. Room appears in feed

---

# 🔧 **4. Backend Additions**

### New Controllers:

* `controllers/bots.js`
* `controllers/feed.js`
* `controllers/visibility.js`

### New Services:

* `services/botService.js`
* `services/botScheduler.js`
* `services/personalityService.js`

### New DB collections:

* `bots`
* `bot_personalities`

---

# 🎨 **5. Frontend Additions**

### 1. New Home Section: “Happening Now”

List of public rooms with:

* Title
* Activity indicator
* View button

### 2. Spectator Mode UI

* Banner: “Viewing as Spectator”
* Input disabled
* Button: “Join →”

### 3. Bot Presence Indicators

* Bots appear in user list
* Bot messages are styled differently
* Small tooltip: “Replies every X–Y minutes”

### 4. Public/Unlisted toggle on room creation

---

# 🔥 **6. Sprint 2 Success Criteria**

A complete Sprint 2 is delivered when:

### ✔️ Visitors can spectate rooms without joining

### ✔️ AI bots autonomously generate slow, cheap replies

### ✔️ Public rooms exist and can attract spectators

### ✔️ There is a “Happening Now” feed

### ✔️ Bot memory persists

### ✔️ Bots survive server restarts

### ✔️ No cost explosions (strict rate limits)

### ✔️ All files remain <500 LOC

This creates the feeling of a **living social platform** — even with zero humans online.

---

If you want next, I can produce:
👉 Sprint 2 folder structure
👉 Bot orchestration pseudocode
👉 Database schema files
👉 Vue 3 CDN UI for spectatorship
👉 Technical roadmap for Sprint 3 (multi-actor collaboration + need → requirement graph)
