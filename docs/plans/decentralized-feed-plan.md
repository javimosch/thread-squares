# Decentralized global feed plan

## Intent

Enable multiple independent Stancio instances to share a **global, decentralized outcome feed** while keeping:

- Local control of rooms and moderation.
- Minimal complexity (no full-blown federation protocol at first).
- Privacy: only sharing intentionally public, aggregated data (e.g. outcome notes + some room metadata), not full message streams.

This should allow small communities or individuals to run their own Stancio instance but still contribute to and benefit from a wider, cross-instance view of what people are arriving at.

---

## Initial scope

- **Read-only federation**: each instance fetches public outcome notes from other instances and merges them into its own "Outcome Feed" on `/`.
- **Opt-in**: an instance must explicitly list which remote instances it wants to pull from.
- **No cross-instance auth**: only public HTTP endpoints with rate limiting.
- **No message-level federation**: only outcomes and high-level room metadata.

Out of scope for v1:

- Cross-instance room joining or message posting.
- Shared moderation tooling.
- Federated login or identity.

---

## Data model for shared feed

The shared feed is built from **public outcome notes** and a thin slice of room metadata.

Minimal shape of a federated outcome item (JSON):

```jsonc
{
  "id": "outcome-id-on-remote",          // opaque string
  "roomId": "room-id-on-remote",        // opaque string
  "instance": "https://stancio.example",// base URL of origin instance
  "summary": "Short outcome text...",    // 280 chars max
  "type": "agreement" | "open_question" | "reflection",
  "roomTopic": "Room topic text",
  "roomActive": false,
  "createdAt": "2025-12-08T21:30:00.000Z"
}
``

Notes:

- `instance` is mandatory so consumers can show the origin and link back to the remote room summary.
- `id` and `roomId` are **not assumed to be globally unique** beyond the `(instance, id)` pair.
- `summary` and `roomTopic` should be sanitized and trimmed by the origin instance.

---

## Federation endpoints (v1 proposal)

### On each instance (provider role)

Expose a read-only, public HTTP API for others to consume.

- `GET /federation/outcomes`

Query parameters:

- `since` (optional, ISO8601): only return outcomes created after this timestamp.
- `limit` (optional, default 50, max 200): pagination size.

Response shape:

```jsonc
{
  "items": [ /* array of outcome objects as above */ ],
  "nextSince": "2025-12-08T21:45:00.000Z" // null if no more
}
```

Implementation notes:

- Backed by local `Outcome` collection with a projection into the federated schema.
- Rate-limited and cached (e.g. 60s) to avoid abuse.
- Only returns rooms explicitly marked as **public/federable** (config flag on room or outcome).

### On each instance (consumer role)

Configuration (e.g. in `.env` or a config file):

- `FEDERATION_PEERS=https://stancio-a.example,https://stancio-b.example`

Local process:

- Background job every N minutes:
  - For each `peer`:
    - Read last `since` cursor from local storage (e.g. collection `FederationCursor`).
    - `GET peer/federation/outcomes?since=...&limit=...`.
    - Upsert outcomes into a local `FederatedOutcome` collection with key `(instance, id)`.
    - Update cursor using `nextSince`.

- Home outcome feed query becomes:
  - Local outcomes (current behavior) **UNION** federated outcomes.
  - Possibly tag federated items visually (badge with instance name).

---

## UI/UX implications

- **Home page feed**
  - Show a mix of local and remote outcomes.
  - For remote items, add a subtle line: `From stancio.example` linking to that instance's room summary page.
  - Optional filter: `Local only` vs `All (federated)`.

- **Room summary links**
  - For federated outcomes, `href` points to the remote `/room-summary?id=...` on that instance.

- **Transparency**
  - Small footer text or info section explaining that the feed may include notes from other community-run instances.

---

## Security and abuse considerations

- Only fetch from **explicitly configured peers**.
- Per-peer:
  - Request timeout and size limits.
  - Basic rate limiting (max calls per minute).
  - Validate URLs (no internal network SSRF).
- Sanitize all text fields before rendering (existing HTML escaping should already handle this, but re-validate).
- Option to **ban** a peer instance via config if it misbehaves or sends low-quality content.

---

## Configuration surface (first pass)

New environment or config variables:

- `FEDERATION_ENABLED=true|false` (default: false)
- `FEDERATION_PEERS` – comma-separated list of base URLs.
- `FEDERATION_POLL_INTERVAL_MS` – default 300000 (5 minutes).
- `FEDERATION_PAGE_SIZE` – default 50.

This should stay optional and off by default so small, self-contained instances don't pay for a feature they don't need.

---

## Implementation phases

### Phase 1 – Local data + API

- [ ] Add `FederatedOutcome` model (or reuse existing Outcome model with `originInstance` field).
- [ ] Implement `GET /federation/outcomes` provider endpoint using existing outcomes.
- [ ] Add basic tests around projection and filtering.

### Phase 2 – Consumer sync job

- [ ] Add federation config parsing from `.env`.
- [ ] Implement background sync job (likely alongside existing bot scheduler).
- [ ] Persist per-peer cursors.
- [ ] Merge federated outcomes into the home outcome feed API.

### Phase 3 – UI polish

- [ ] Visually distinguish remote vs local outcomes.
- [ ] Optional filter toggle (local / all).
- [ ] Small explanatory copy on the home page.

### Phase 4 – Hardening

- [ ] Rate limiting and caching for `/federation/outcomes`.
- [ ] Peer ban/block list.
- [ ] Observability: basic metrics or logs per peer.

---

## Longer-term extensions (future, not committed)

These are intentionally beyond the first iteration but worth keeping in mind:

- **Room-level federation**: the ability to mirror or subscribe to a remote room's outcomes in near real time.
- **Discovery**: a public directory of Stancio instances that choose to advertise themselves.
- **Signed updates**: signing outcome payloads so consumers can verify origin integrity.
- **Interop with other protocols**: mapping this minimal federation model onto something like ActivityPub if needed later, without committing to it now.
