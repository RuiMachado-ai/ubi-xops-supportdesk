# SupportDesk Web

React (Vite) single-page app for creating and browsing support tickets through the SupportDesk API.

## Run locally

1. Requires Node.js >=22. From `frontend/`, run `npm ci`.
2. Copy `.env.example` to `.env` and set `VITE_PROXY_TARGET` (the backend URL).
3. Start the backend, then `npm run dev` (http://localhost:5173).
4. Sign in with an account created in the backend with `backend/scripts/provision-user.js`.

Other scripts: `npm run build` writes `dist/`, `npm test` runs Vitest, `npm run lint` runs oxlint.

## How it talks to the API

- Requests go to `/api/...`; the Vite dev server proxies them to the backend (`VITE_PROXY_TARGET`) without the `/api` prefix. The browser only talks to the same origin, so the backend needs no CORS.
- The login screen asks for email and password and calls `POST /auth/login`. The returned token is sent as `Authorization: Bearer <token>`. Sign out calls `POST /auth/logout`.
- Status changes use `PATCH /tickets/:id/status` (only `in_progress` or `closed`). The support reply is a comment (`POST /tickets/:id/comments`); the ticket page shows the latest comment from someone other than the ticket creator.

## CI

`.github/workflows/frontend-ci.yml` runs in `frontend/` with Node.js 22: `npm ci`, `npm run lint`, `npm test` and `npm run build`. The tests cover the session, the API client and form validation.

## Deploy (Render)

The app is published as a Render Static Site.

- Root Directory `frontend`, build command `npm ci && npm run build`, publish directory `dist`.
- Rewrite `/api/*` to the backend (which receives the path without `/api`) and `/*` to `/index.html`, so internal pages survive a reload.
- The app needs no environment variables on Render, and no credentials are bundled into the published JavaScript.

## Limits

- The backend allows 5 login attempts per 15 minutes per IP and per email. Behind the Render rewrite, visitors may share the same IP; this was not verified.
- The deploy is done by Render, not by a repository workflow, so nothing checks the published site automatically.
- Semgrep in `security-gates.yml` scans only `backend/src`; the frontend code has no SAST of its own.
- UI components come from shadcn/ui (`src/components/ui`); add more with `npx shadcn@latest add <name>`.
