# Stancio

Anonymous, ephemeral rooms with a live **Consensus Map**. No auth, no profiles, no infinite feeds – just short-lived conversations where disagreement is visible instead of gamified.

---

## What this repo contains

- **Backend** in `backend/`
  - Express server, controllers, and Mongo models for rooms, messages, bots, and outcomes
- **Frontend** in `public/`
  - CDN-only Vue 3 + Tailwind + DaisyUI
  - Views: home, room, room summary, manifesto, what/why/how pages
- **Scripts** in `scripts/`
  - Small helpers like `seed-rooms.js`

The app is intentionally small and composable: no build tools, one HTML per view, JS modules for behavior.

---

## Features

- **Ephemeral rooms** – short-lived topics that close when they go quiet
- **Anonymous identity** – random pseudonyms, no login, no profiles
- **Consensus Map** – live 2D map of mood × stance per room
- **Spectator → participant flow** – land as a viewer, click to join
- **Outcome notes** – rooms can emit “what we arrived at” summaries
- **Ambient bots** – slow AI bots that keep rooms readable and alive
- **No engagement treadmill** – no global feed, no likes, no ads

---

## Future: decentralized global feed

Stancio is designed to stay small and self-hostable, but a future iteration aims to support a
**decentralized, multi-instance outcome feed**:

- Multiple independent Stancio instances opt in to share public outcome notes.
- Each instance can pull and merge outcomes from a configured set of peers.
- The home outcome feed can then show a wider, cross-instance view while each community keeps
  control over its own rooms and moderation.

This is intentionally not implemented yet, but the high-level design is captured in
`docs/plans/decentralized-feed-plan.md`.

---

## Running locally

Requirements:

- Node.js 18+
- MongoDB running locally or accessible via URI

```bash
# Install dependencies
npm install

# Copy environment file and configure
cp .env.example .env

# Start MongoDB (if not already running)
mongod

# Start the server
npm start

# or, during development with file watching
npm run dev
```

Then open `http://localhost:3000`.

Optional: seed some starter rooms:

```bash
npm run seed:rooms
```

---

## Environment variables

Defined in `.env` (see `.env.example`):

| Variable            | Description                                  |
| ------------------- | -------------------------------------------- |
| `PORT`              | Server port (default: `3000`)                |
| `MONGODB_URI`       | MongoDB connection string                    |
| `OPENROUTER_API_KEY`| OpenRouter API key for AI sentiment/bots     |
| `OPENROUTER_BASE_URL` | OpenRouter API base URL                    |
| `AI_MODEL`          | Model name for the OpenRouter client         |

---

## High-level API surface

Only the main groups are listed here; see controllers under `backend/controllers/` for exact behavior.

- **Rooms**
  - `GET /api/rooms` – list active rooms
  - `POST /api/rooms` – create a room
  - `GET /api/rooms/:id` – room details
  - `POST /api/rooms/:id/join` – join as anonymous user
  - `POST /api/rooms/:id/activate` – become active participant
- **Messages & consensus**
  - `POST /api/rooms/:id/messages` – send message
  - `GET /api/rooms/:id/messages` – list recent messages
  - `GET /api/rooms/:id/consensus` – current consensus map data
  - `GET /api/rooms/:id/stream` – Server-Sent Events stream
- **Outcomes & feed**
  - Endpoints backing the outcome feed on `/` and room summaries

---

## Support

If you’d like to support the project, you can donate via Buy Me a Coffee:

https://buymeacoffee.com/arancibiajf

---

## Deployment notes

This repo includes a small `manage.js` helper and Docker Compose files used for deploying to a remote host. The exact workflow is environment-specific, but the app itself is a single Node.js process backed by MongoDB.
