# Todo Platform

Cloudflare Workerd Todo Platform with Hono, Durable Objects, SQLite, Drizzle
ORM, Queues, KV, R2, and a vanilla HTML/CSS/JavaScript frontend.

## Architecture

- The Hono Worker routes public HTTP and WebSocket requests.
- `UserDirectory` owns the central user-to-shard mapping.
- `UserShard` reserves shard capacity and creates a per-user database.
- `UserDatabase` owns one SQLite database per user, authentication sessions,
  Todo CRUD, and real-time WebSocket broadcasts.
- Drizzle migrations are maintained separately for the directory, shard, and
  per-user databases.
- Queues, KV, and R2 are environment-specific bindings.

The existing sharding and Durable Object architecture is preserved.

## Folder Structure

```text
todo-clean/
├── workerd/
│   ├── src/
│   │   ├── app.ts
│   │   ├── config/
│   │   ├── db/
│   │   ├── durable-objects/
│   │   ├── middleware/
│   │   ├── routes/
│   │   ├── services/
│   │   ├── types/
│   │   └── utils/
│   ├── drizzle/
│   ├── drizzle-directory/
│   ├── drizzle-user-shard/
│   ├── wrangler.jsonc
│   └── package.json
├── frontend/
├── manager/
├── ENVIRONMENTS.md
└── command.md
```

## Installation

```powershell
cd C:\Users\ASUS\Desktop\AR\Work\todo-clean\workerd
npm ci
```

Frontend dependencies are separate:

```powershell
cd C:\Users\ASUS\Desktop\AR\Work\todo-clean\frontend
npm ci
```

## Local Development

Start the development Worker:

```powershell
cd C:\Users\ASUS\Desktop\AR\Work\todo-clean\workerd
npm run dev
```

This runs `wrangler dev --env dev` with local state in
`.wrangler/state/dev`. It does not deploy.

Start the frontend:

```powershell
cd C:\Users\ASUS\Desktop\AR\Work\todo-clean\frontend
npx http-server -p 5500
```

`frontend/config.js` uses the frontend hostname for API and WebSocket
connections:

- Development: `http://192.168.10.203:8787`
- Staging simulation: `http://192.168.10.203:8788`
- Production simulation: `http://192.168.10.203:8789`

Use `http://192.168.10.203:5500/?env=staging` for the staging simulation,
and `http://192.168.10.203:5500/?env=production` for the production
simulation.

Local staging and production simulations use separate persisted state:

```powershell
npm run dev:staging
npm run dev:production
```

These commands only run local Wrangler development servers.

## Database Initialization

This project does not use D1. It uses SQLite storage inside Durable Objects.

- A fresh local environment uses a new `--persist-to` path.
- A fresh remote Worker name starts with empty Durable Object storage.
- The Durable Object constructors run the relevant Drizzle migration history
  on first access.
- Do not copy existing data into a test environment.
- Do not delete existing database files or old local state.

The migration histories are:

- `workerd/drizzle` for `UserDatabase`
- `workerd/drizzle-directory` for `UserDirectory`
- `workerd/drizzle-user-shard` for `UserShard`

## Drizzle Migration Workflow

Generate migrations after schema changes:

```powershell
npm run drizzle:generate:todos
npm run drizzle:generate:directory
npm run drizzle:generate:shard
```

Review generated SQL and snapshots before committing. Never run destructive
migrations automatically. Apply migrations independently by deploying the
target Worker environment.

## Environment Deployment

Before deployment, replace all `replace-with-*` values in `wrangler.jsonc`
with resources created for that environment. See
[ENVIRONMENTS.md](ENVIRONMENTS.md).

Validate configuration without deploying:

```powershell
npx wrangler deploy --dry-run --env dev
npx wrangler deploy --dry-run --env staging
npx wrangler deploy --dry-run --env production
```

Development:

```powershell
npm run deploy:dev
```

Staging:

```powershell
npm run deploy:staging
```

Production requires an intentional command:

```powershell
npm run deploy:production
```

No command automatically deploys production.

## Validation Commands

```powershell
npm run typegen
npm run typecheck
npm run lint
npm run test
```

The project currently has no configured ESLint or test suite. `lint` runs the
strict TypeScript compiler, and `test` uses Node's test runner with zero tests.

## Environment Configuration

`wrangler.jsonc` contains explicit `dev`, `staging`, and `production`
environments. Each environment has its own:

- Worker name
- Durable Object bindings
- KV namespace
- R2 bucket
- Queue producer and consumer
- `APP_ENV`
- `ALLOWED_ORIGINS`

Local secrets belong in ignored `.dev.vars` files. Never commit secrets.

## Git Branch and Release Workflow

- `main`: production
- `staging`: release testing
- `develop`: active development
- `feature/*`: individual features

Expected flow:

1. Develop on `develop` or `feature/*`.
2. Test locally.
3. Merge approved changes into `staging`.
4. Deploy staging and test it.
5. Merge approved changes into `main`.
6. Deploy production with explicit approval.

The repository is connected to `origin` at
`https://github.com/Sokliang/todo-workerd.git`. Branch creation and pushes
should follow [DEPLOYMENT_WORKFLOW.md](DEPLOYMENT_WORKFLOW.md).

## Avoiding Production Changes

- Use `npm run dev` for active development.
- Never use staging or development resource IDs for production.
- Never use production resource IDs for staging or development.
- Use `--env staging` or `--env production` only for explicit local
  simulations or deployments.
- Review `wrangler deploy --dry-run` output before deployment.
- Keep production deployment as an intentional command.
