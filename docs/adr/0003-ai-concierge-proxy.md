# ADR-0003: Move the AI concierge behind a server-side proxy

- **Status:** Accepted — implemented as the Vercel Function `api/chat.js`
- **Date:** 2026-10-24

## Context
The concierge calls the Gemini API from the browser. Any `VITE_*` key is public, so anyone can copy it and spend the quota.

## Decision
- **Server-side proxy:** `POST /api/chat` reads `GEMINI_API_KEY` (never `VITE_`), builds the prompt from the live menu, validates/caps message, history and cart, rate-limits per IP, parses the JSON reply and sanitises actions before returning them. Without a key, or with `DEMO_MODE=1`, it returns the demo message and never calls Gemini.
- **Client:** `services/concierge.js` posts `{ userText, history, cart }` to `/api/chat` and re-sanitises actions against the current menu; no key enters the browser bundle.

## Consequences
✅ Key never ships to browsers; abuse is rate-limited. ⚠️ The in-memory rate limit is per serverless instance (move to shared storage if abuse appears); adds one network hop.
