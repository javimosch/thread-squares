# Room Outcome Plan

## 1. Goal and constraints

**Goal:**
Capture what a room *arrived at* (agreements, open questions, reflections) in a way that:

- **Preserves privacy**: no exposure of individual messages or identities.
- **Avoids social scoring**: no likes, no per-item vote counts, no leaderboards.
- **Matches the manifesto**: people over profiles, small composable tech, visualising disagreement without turning it into drama.
- **Fits the current POC**: simple Node + Express + Mongo + Vue CDN, with existing `Room` and `Message` models and `consensusService`.

This is intentionally **not** a full “consensus board” with voting. It is a layer of **room-level notes** that can survive after chat and live presence have faded.

---

## 2. Concept: RoomOutcome

### 2.1 What is a RoomOutcome?

A `RoomOutcome` is a short note attached to a room that summarises something the group wants to remember:

- **agreement** – “We mostly agree that…”
- **open_question** – “We still don’t know / need to explore…”
- **reflection** – “What we learned / how it felt / meta-level notes…”

Design choices:

- Text-first, no counts, no visible authorship.
- Small in number (hard cap per room) to force synthesis.
- Optional: can be created toward the end of a room or while it is cooling down.

### 2.2 Relationship to existing concepts

- **Messages**: fast, ephemeral, many, carry stance + mood.
- **Consensus map**: aggregate over recent messages (center + tension + distributions).
- **RoomOutcome**: slow, few, textual summaries that reflect where the room ended up (agreements, open questions, reflections).

No direct link from outcome to individual messages is exposed in the UI.

---

## 3. Data model

### 3.1 Mongoose schema (draft)

New file: `backend/models/RoomOutcome.js`

```js
const mongoose = require('mongoose');

const roomOutcomeSchema = new mongoose.Schema({
  roomId: {
    type: String,
    required: true,
    index: true
  },
  type: {
    type: String,
    enum: ['agreement', 'open_question', 'reflection'],
    required: true
  },
  summary: {
    type: String,
    required: true,
    maxlength: 280
  },
  // Optional internal attribution, not exposed in API responses
  createdByNickname: {
    type: String
  },
  createdAt: {
    type: Date,
    default: Date.now
  }
});

module.exports = mongoose.model('RoomOutcome', roomOutcomeSchema);
```

Key constraints:

- No public `id` needed beyond Mongo `_id`.
- `summary` is short (tweet-length) to encourage synthesis rather than full transcripts.
- `createdByNickname` can be used for abuse-control / moderation but is *not* sent to the client.

### 3.2 Limits and lifecycle

- **Max outcomes per room**: e.g. `MAX_OUTCOMES_PER_ROOM = 5`.
- **Types per room**:
  - No hard constraint initially, but we could later enforce at most N of each type.
- **Persistence**:
  - Outcomes persist as long as the `Room` document is kept.
  - When a room is hard-deleted (cleanup), associated outcomes are also deleted.

---

## 4. API design

New controller: `backend/controllers/outcomeController.js`  
New service: `backend/services/outcomeService.js`

### 4.1 Routes

Mounted under `/api` in `backend/routes.js`:

- `GET /api/rooms/:id/outcomes`
- `POST /api/rooms/:id/outcomes`

No update/delete in v1.

### 4.2 GET /api/rooms/:id/outcomes

**Purpose:**
Return all outcomes for a room, grouped only by type and creation time.

**Response (example):**

```json
{
  "roomId": "abc123",
  "outcomes": [
    {
      "type": "agreement",
      "summary": "We mostly agree that city centres should have car-free streets.",
      "createdAt": "2025-01-01T12:00:00.000Z"
    },
    {
      "type": "open_question",
      "summary": "How do we handle deliveries and accessibility?",
      "createdAt": "2025-01-01T12:05:00.000Z"
    }
  ]
}
```

Notes:

- No author field in response.
- Ordered by `createdAt` ascending or descending (decide in implementation; likely ascending to read like notes).

### 4.3 POST /api/rooms/:id/outcomes

**Purpose:**
Allow a participant to add one outcome note.

**Request body:**

```json
{
  "type": "agreement",        // "agreement" | "open_question" | "reflection"
  "summary": "We mostly agree that ..." // 1–280 chars
}
```

**Validation rules:**

- Room must exist and not be hard-deleted.
- Room should be either:
  - active, or
  - recently inactive (e.g. lastActivityAt within last X minutes/hours).
- `summary` length 1–280.
- Enforce `MAX_OUTCOMES_PER_ROOM` (return 400 with clear error if exceeded).
- Optional: only allow if request is tied to a participant session (non-spectator).

**Response (example):**

```json
{
  "type": "agreement",
  "summary": "We mostly agree that city centres should have car-free streets.",
  "createdAt": "2025-01-01T12:00:00.000Z"
}
```

No `createdByNickname` in payload.

### 4.4 Service responsibilities (draft)

`outcomeService`:

- `listOutcomes(roomId)`
  - Fetch outcomes by `roomId`, sort by `createdAt`.
- `createOutcome(room, payload, options)`
  - Enforce limits.
  - Optionally attach `createdByNickname` internally.
  - Persist and return safe public shape.

---

## 5. UI hooks (future work)

### 5.1 Room view (`public/room.html`)

New section: **Room Outcomes**

- Placement: right column under consensus map, or bottom section on mobile.
- Content:
  - Group by type with small badges:
    - Agreements
    - Open questions
    - Reflections
  - Each outcome as a small text card.
- Interaction (v1):
  - Button: “Add outcome” (participants only).
  - Modal or inline form:
    - Select `type` (radio or dropdown).
    - Textarea for `summary`.
    - Submit → POST.
  - Disabled when room already has `MAX_OUTCOMES_PER_ROOM` notes.

No editing or deleting in v1.

### 5.2 Home view (`public/index.html`)

Extend existing `/api/feed` stats payload and right-hand card:

- Backend: add to `feedController.getPublicFeed`:
  - `stats.outcomesLast24h`: total number of outcomes created in last 24h.
  - `stats.roomsWithOutcomesLast24h`: number of distinct rooms that have at least one outcome in last 24h.
  - (Optional) `stats.agreementShareLast24h`: share of outcomes whose `type === 'agreement'`.

- Frontend card could show, for example:
  - "Rooms that wrote at least one outcome (24h)"
  - "Outcome notes captured (24h)"
  - Optionally: "Share of outcomes that are agreements" as a %.

These are room-level aggregates, no exposure of individual content on the home page.

---

## 6. Manifesto alignment check

Mapping to `public/manifesto.html` principles:

- **People over profiles**
  - Outcomes belong to rooms, not to users; no public author field.

- **Anonymous, but not careless**
  - Outcomes ask for deliberate, written summaries, not quick reactions.
  - Optional internal `createdByNickname` can support moderation without public exposure.

- **No engagement treadmill**
  - No likes, scores, or counts per outcome.
  - Hard cap on number of outcomes per room.

- **Visualising disagreement**
  - `open_question` outcomes explicitly represent unresolved areas.
  - Works alongside the consensus map tension metric.

- **Small, composable technology**
  - Single model, single controller, single service.
  - No new infra; rides on existing Mongo/Express setup.

- **Bots as slow companions** (future option)
  - In later sprints, bots could propose draft outcomes based on the conversation, but humans always control what gets saved.

---

## 7. Next implementation steps (if we proceed)

1. **Backend model**
   - Add `RoomOutcome` schema in `backend/models/RoomOutcome.js`.

2. **Service + controller**
   - Implement `outcomeService` and `outcomeController` as per section 4.

3. **Routes**
   - Wire routes into `backend/routes.js` under `/api/rooms/:id/outcomes`.

4. **Feed stats**
   - Extend `feedController.getPublicFeed` to compute outcome-related stats for the right-hand card.

5. **Room UI**
   - Add a "Room Outcomes" section to `public/room.html` and small Vue logic in `public/js/room.js` to load and create outcomes.

6. **Review & iterate**
   - Check real usage: are people actually writing outcomes?
   - Adjust limits (max outcomes per room) and copy based on behaviour.
