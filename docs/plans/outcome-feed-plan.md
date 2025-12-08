# Outcome Feed & Search Plan

## 1. Goal

Expose **RoomOutcome** as a first-class, searchable front feed for the platform, while:

- Preserving anonymity and privacy (no per-user data, no raw message search).
- Avoiding social scoring / drama dynamics (no likes, no vote counts, no popularity ranking).
- Making outcomes discoverable regardless of whether their rooms are **active** or **closed**.
- Reusing the existing stack: Node + Express + Mongo + Vue CDN.

Outcomes become the **public memory layer** of the platform. Rooms are where talks happen; outcomes are what get surfaced.

---

## 2. Conceptual model

### 2.1 Existing entities

- `Room`
  - Active or inactive, with `topic`, `active`, `lastActivityAt`, etc.
- `Message`
  - Anonymous messages with `mood` + `stance`, used for consensus map.
- `RoomOutcome`
  - Room-level notes (agreement / open_question / reflection) capturing what should be remembered.

### 2.2 New concept: Outcome index

We treat all `RoomOutcome` entries as part of a **global index**:

- Independent of room state (`active` / `inactive`).
- Searchable by:
  - Outcome `summary` text
  - Associated `room.topic`
  - Outcome `type` (agreement / open_question / reflection)
- Viewable in front feeds and result lists.

Rooms remain the context and source, but are not required to be active for outcomes to be visible.

---

## 3. Data & API design

### 3.1 Data shape for the feed

For the front feed and search results, we want a **safe, compact projection** of outcomes:

```json
{
  "id": "outcomeId",
  "summary": "We mostly agree that ...",
  "type": "agreement",
  "createdAt": "2025-01-01T12:00:00.000Z",
  "roomId": "abc123",
  "roomTopic": "Should cities ban cars in downtown?",
  "roomActive": true
}
```

Notes:

- No nicknames, no per-user info.
- Only room-level context: topic + active/closed flag.
- `roomId` is included for optional deep links (room view / summary page), but not required for basic consumption.

### 3.2 Endpoints

#### 3.2.1 Outcome feed

`GET /api/outcomes`

Query params:

- `limit` (default 20, max 100)
- `offset` (default 0)
- `types` (comma-separated subset of `agreement,open_question,reflection`, optional)

Behaviour:

- Returns outcomes sorted by `createdAt DESC`.
- Filters by `type` if provided.

Response:

```json
{
  "outcomes": [ ...projected outcomes... ],
  "total": 123,
  "hasMore": true
}
```

#### 3.2.2 Outcome search

`GET /api/outcomes/search`

Query params:

- `q` (optional, string query term; if omitted, behaves like `/api/outcomes`)
- `types` (optional, as above)
- `state` (optional: `active`, `closed`, or `any` [default])
- `limit`, `offset` as above

Search semantics (v1, simple):

- Case-insensitive substring search on:
  - `summary`
  - `room.topic`
- Uses basic Mongo `$regex` filters (no full-text index initially).

Response shape identical to `/api/outcomes`.

### 3.3 Implementation sketch (backend)

New service: `backend/services/outcomeFeedService.js`

Responsibilities:

- `getOutcomes({ limit, offset, types })`
- `searchOutcomes({ q, types, state, limit, offset })`

Implementation details:

- Joins `RoomOutcome` with `Room` by `roomId`:
  - Single aggregated query using `$lookup`, or
  - Two-step fetch (outcomes + map of rooms) for simplicity.
- Derives `roomActive` from `Room.active`.
- Applies filters:
  - `types` → `RoomOutcome.type` in list.
  - `state` → `Room.active === true/false` or skip.
  - `q` → `$regex` against `RoomOutcome.summary` and `Room.topic`.

New controller: `backend/controllers/outcomeFeedController.js`

- `listOutcomes` → `/api/outcomes`
- `searchOutcomes` → `/api/outcomes/search`

Routes (in `backend/routes.js`):

```js
router.get('/outcomes', outcomeFeedController.listOutcomes);
router.get('/outcomes/search', outcomeFeedController.searchOutcomes);
```

---

## 4. Frontend design

### 4.1 Home page: outcome feed block

Where: `public/index.html`, center column, below or above tabs.

Section title: **"What people are arriving at"** (or similar).

List item layout:

- Summary (1–2 lines, truncated with `line-clamp`).
- Meta row with:
  - Type badge: Agreement / Open question / Reflection.
  - Room topic (truncated) or small tag-style text.
  - Relative time: `formatTimeAgo(createdAt)`.

Interaction:

- Each item links to a **room summary view** at `/room?id=ROOM_ID&archived=1` or a dedicated `/outcome?id=OUTCOME_ID` page (v2).

Vue state additions in `public/js/home.js`:

- `outcomesFeed = ref([])`
- `outcomesLoading = ref(false)`
- `outcomesHasMore = ref(false)`
- `outcomesPage = ref(1)`

Methods:

- `loadOutcomesFeed(page = 1, append = false)`
- `loadMoreOutcomes()`

Lifecycle:

- Initial load in `onMounted` alongside existing `loadFeed` / `loadRooms`.

### 4.2 Search UI (v1)

Location: either on home page or a separate `/outcomes` view. For v1, minimal integration:

- Small search input above the outcome feed:

  - Placeholder: "Search outcomes (topic or summary)…"
  - On submit: calls `/api/outcomes/search?q=...` and replaces the feed.

- Optional type filter chips (for later):
  - All, Agreements, Open questions, Reflections.

The important part is that **search scopes only outcomes**, not messages.

---

## 5. Privacy & manifesto alignment

- **No user metrics:**
  - We never expose `createdByNickname`.
  - We do not show number of participants, votes, or reactions per outcome.

- **Rooms vs outcomes:**
  - Outcomes are room-level artifacts, not personal posts.
  - Clicking an outcome leads to room context or a summary page, not to a user profile.

- **No drama ranking:**
  - Sorting by `createdAt DESC` (recent first) by default.
  - No popularity-based boosts.

- **Visualising disagreement safely:**
  - `type = open_question` surfaces unresolved areas.
  - Room state (`active` / `closed`) is visible but not emphasised as a status symbol.

---

## 6. Implementation steps

1. **Backend service + controller**
   - Create `outcomeFeedService.js` with `getOutcomes` + `searchOutcomes`.
   - Create `outcomeFeedController.js`.
   - Wire routes in `backend/routes.js`.

2. **Home outcome feed block**
   - Extend `public/js/home.js` with outcome feed state + loaders.
   - Add outcome feed section UI in `public/index.html`.

3. **Optional simple search**
   - Add optional search input hooked to `/api/outcomes/search`.

4. **Room context link (optional)**
   - Decide whether feed items link to:
     - `room.html` in read-only/archived mode, or
     - a dedicated `outcome.html` summary page.

5. **Review & iterate**
   - Validate that the feed feels like a "public memory" layer, not a drama feed.
   - Adjust wording, positioning, and filters as needed.
