# SupportDesk Web

React (Vite) single-page app for creating and browsing support tickets through the SupportDesk API.

## Run

1. Requires Node.js >=22. From `frontend/`, run `npm ci`.
2. Copy `.env.example` to `.env` and fill in the two demo accounts (created with `backend/scripts/provision-user.js`) and `VITE_PROXY_TARGET` (the backend URL).
3. Start the backend, then `npm run dev` (http://localhost:5173).

Other scripts: `npm run build` writes `dist/`, `npm test` runs Vitest, `npm run lint` runs oxlint.

## How it talks to the API

- Requests go to `/api/...`; the Vite dev server proxies them to the backend (`VITE_PROXY_TARGET`) without the `/api` prefix. The browser only talks to the same origin, so the backend needs no CORS.
- The login screen ("Quem está a entrar?") asks for a role. The app then signs in to `POST /auth/login` with the demo account of that role and sends the returned token as `Authorization: Bearer <token>`. Sign out calls `POST /auth/logout`.
- Status changes use `PATCH /tickets/:id/status` (only `in_progress` or `closed`). The support reply is a comment (`POST /tickets/:id/comments`); the ticket page shows the latest comment from someone other than the ticket creator.

## Limits

- `VITE_*` variables are visible in the browser, so the demo accounts must be disposable and hold no real data. This setup is for local demos, not a public deployment.
- The backend allows 5 login attempts per 15 minutes per IP and per email.
- UI components come from shadcn/ui (`src/components/ui`); add more with `npx shadcn@latest add <name>`.
