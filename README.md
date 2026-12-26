# EDU CRM

Learning center management MVP for Tinchlik, Chilonzor, and Yunusobod. The project is a TypeScript monorepo: Next.js in apps/web, NestJS REST API in apps/api, and shared Zod contracts in packages/shared. PostgreSQL and Prisma hold all application data. Interface copy is Uzbek and business time uses Asia/Tashkent.

## Local setup

Requirements: Node.js 24 or newer, npm 11 or newer, and Docker Compose with PostgreSQL support.

1. Copy .env.example to .env. Set a random SESSION_SECRET of at least 32 characters and unique initial Superadmin login/password. Do not commit .env.
2. Start the database: docker compose up -d db.
3. Install dependencies: npm ci.
4. Generate Prisma client: npm run db:generate.
5. Apply migrations and seed roles, branches, courses, and the environment-configured Superadmin: npm run db:migrate then npm run db:seed.
6. Start both apps: npm run dev.
7. Open http://localhost:3000; API is at http://localhost:4000/api, Swagger at http://localhost:4000/api/docs.

The first Superadmin is only created when both INITIAL_SUPERADMIN_LOGIN and INITIAL_SUPERADMIN_PASSWORD are set and the password is not the placeholder in .env.example. The seed hashes the password with Argon2id and never prints it.

## Commands

- npm run dev — web and API in watch mode.
- npm run build — shared package, API, and web production builds.
- npm run typecheck — TypeScript checks for all workspaces.
- npm test — API unit tests.
- npm run db:generate — regenerate Prisma client.
- npm run db:migrate — create/apply a development migration.
- npm run db:seed — idempotently seed system roles, branches, courses, and optional first Superadmin.
- npm run db:deploy -w @edu-crm/api — apply committed migrations in deployment.

## Runtime notes

Dedicated portals are available at `/teacher/login` and `/student/login`. Teacher accounts use the existing staff identity; Student accounts use separate Argon2-hashed credentials and a dedicated session cookie. Demo accounts and the explicit development seed command are documented in [docs/DEMO_ACCOUNTS.md](docs/DEMO_ACCOUNTS.md). Demo accounts are rejected outside development.

For demo data in a development shell, set `$env:ENABLE_DEMO_SEED='true'`, run `npm run db:demo-seed -w @edu-crm/api`, then remove the shell variable. The seed is idempotent and refuses to overwrite existing non-demo accounts.

Browser requests use the NEXT_PUBLIC_API_URL build-time value and HTTP-only session cookies. In production, set it to the public HTTPS API URL and set WEB_ORIGIN to the exact HTTPS web origin. Put both services behind a TLS reverse proxy. API authorization uses the live database role and activation state on every protected request.

Read the implementation and known limitations in docs/PROJECT_PROGRESS.md before deploying this MVP.
