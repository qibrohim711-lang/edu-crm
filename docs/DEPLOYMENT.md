# Deployment

1. Provision PostgreSQL 17 and a TLS reverse proxy. Restrict PostgreSQL to the API/backup network.
2. Set DATABASE_URL, a random 32+ character SESSION_SECRET, initial Superadmin credentials, WEB_ORIGIN, and the public NEXT_PUBLIC_API_URL build argument. Use secret storage, not committed env files.
3. Build services with Docker Compose. The web API URL is compiled into the Next.js bundle, so set it at build time.
4. Apply migrations with npm run db:deploy -w @edu-crm/api; seed only if required.
5. Terminate HTTPS at the proxy and forward the original Host/Proto. Secure cookies are enabled in production.
6. Backups: start the optional daily backup service with docker compose --profile backup up -d backup. It runs pg_dump once at start and every 24 hours, retaining 14 days under ./backups. Store a copy off-host and periodically verify restore with pg_restore into a separate database.

The repository environment lacked Docker and PostgreSQL, so container startup, real migration application, and restore have not been verified here. HTTPS reverse-proxy configuration must be supplied by the deployment environment.
