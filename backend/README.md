# SupportDesk API - Sprint 2
Experimental API without authentication: do not expose publicly or use real personal data.
Requires Node.js >=22 and PostgreSQL. From backend/, run npm install.
Set DATABASE_URL in your shell; never commit credentials. Apply the schema with:
psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f sql/001_create_tickets.sql
Then run npm start (PORT defaults to 3000). Schema migration is not automatic.
GET /health reports liveness, not database readiness.
POST /tickets accepts title, description, affectedService, category (hardware/software/access/network), priority (low/medium/high). Returns 201 and status open.
GET /tickets supports limit (1-100) and offset. GET /tickets/:id returns detail or 404.
Run npm test. Set TEST_DATABASE_URL to a dedicated disposable database to include integration; otherwise integration is explicitly skipped. Tests create the schema and roll back inserted rows, but schema and sequence changes may persist. Never use production or a shared database.
CI uses temporary PostgreSQL with trust authentication solely for tests; never use trust for deployment.
Pending: committed lockfile and npm ci, security gates, AI gates, deployment and authentication. No compiled build is implemented. Verify Actions before claiming tests passed.
