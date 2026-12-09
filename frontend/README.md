# SupportDesk Web - Sprint 2
React (Vite) single-page app for creating and browsing support tickets through the SupportDesk API.
Requires Node.js >=22. From frontend/, run npm ci.
Copy .env.example to .env and set VITE_API_URL to the API base URL (default http://localhost:3000). The API must list this app's origin in CORS_ORIGINS (e.g. http://localhost:5173).
npm run dev starts the dev server; npm run build writes dist/.
npm test runs Vitest; npm run lint runs oxlint.
UI components come from shadcn/ui (src/components/ui); add more with npx shadcn@latest add <name>.
On first visit the app asks who is entering: Colaborador (creates and follows own tickets) or Técnico de suporte (sees all tickets, changes status, writes a response). The choice and name are kept in sessionStorage (one identity per browser tab) and sent to the API as X-User-Role / X-User-Name. There is no password: this is declared identity, not authentication.
