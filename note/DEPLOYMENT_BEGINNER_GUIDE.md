# Deployment Beginner Guide

This guide explains the project without assuming that you already know
Cloudflare, Wrangler, Git branches, or migrations.

## The Three Kinds of Environment

| Purpose | Git branch | Wrangler environment | Local port |
| --- | --- | --- | --- |
| Active development | `develop` or `feature/*` | `dev` | 8787 |
| Release testing | `staging` | `staging` | 8788 |
| Real users | `main` | `production` | 8789 |

The Git branch and the Wrangler environment are separate things:

- Git decides which source code version you are working on.
- Wrangler decides which Cloudflare Worker and resources the command uses.

## Local URL vs Remote URL

`http://192.168.10.203:8787` is a local LAN URL. It is reachable by devices on
the same private network.

`http://localhost:8787` is reachable only from the current computer.

The two addresses point to the same local development server, but
`192.168.10.203` is used by another device on your LAN.

Remote/online Workers use HTTPS, for example:

```text
https://todo-platform-production.<your-subdomain>.workers.dev
```

Or a custom domain:

```text
https://api.todo.example.com
```

The current local CORS list contains only HTTP origins:

```text
http://localhost:5500,http://192.168.10.203:5500
```

This is correct for local development. A remote HTTPS frontend must be added
to the remote environment's `ALLOWED_ORIGINS`, for example:

```text
https://todo.example.com
```

`ALLOWED_ORIGINS` is the browser's CORS allow-list. It does not make the
backend HTTPS and it does not change the Worker URL.

## What `npm run dev` Does

From `workerd/`:

```powershell
npm run dev
```

This starts a local Wrangler server on:

```text
http://192.168.10.203:8787
```

It:

- Uses the `dev` Wrangler environment.
- Uses local, isolated development state.
- Does not deploy to Cloudflare.
- Does not modify staging or production.

The frontend server is separate:

```powershell
cd frontend
npm run dev
```

It serves the frontend on:

```text
http://192.168.10.203:5500
```

The frontend automatically sends API traffic to port 8787 for the development
environment.

## What the Staging and Production Local Commands Do

From `workerd/`:

```powershell
npm run dev:staging
npm run dev:production
```

These are local simulations:

- `dev:staging` uses port 8788 and local staging state.
- `dev:production` uses port 8789 and local production state.
- Neither command deploys to Cloudflare.
- Each command uses a separate local persistence directory.

Frontend URLs:

```text
http://192.168.10.203:5500/?env=staging
http://192.168.10.203:5500/?env=production
```

The query parameter selects the local API port.

## What the Deploy Commands Do

The deploy commands send the current local source code to Cloudflare:

```powershell
npm run deploy:dev
npm run deploy:staging
npm run deploy:production
```

- `deploy:dev` deploys the remote `todo-platform-dev` Worker.
- `deploy:staging` deploys the remote `todo-platform-staging` Worker.
- `deploy:production` deploys the remote `todo-platform-production` Worker.

These are real Cloudflare deployments. They are not local servers.

Before deploying, run a dry-run:

```powershell
npx wrangler deploy --dry-run --env staging
npm run deploy:staging
```

The dry-run shows the target Worker and bindings without deploying.

Production deployment is intentionally explicit. It must not be run
automatically by a development push.

## What the Drizzle Commands Do

The project has three SQLite migration histories:

- `drizzle` for each user's Todo database.
- `drizzle-directory` for `UserDirectory`.
- `drizzle-user-shard` for `UserShard`.

Generate a migration only after changing a schema:

```powershell
npm run drizzle:generate:todos
npm run drizzle:generate:directory
npm run drizzle:generate:shard
```

These commands:

- Read the TypeScript schema.
- Create migration SQL and snapshot files.
- Do not deploy anything.
- Do not modify existing database data.

Migration files are generated once in source code. Then each environment
applies the pending migration history to its own Durable Object storage.

For example:

1. Change the Todo schema.
2. Run `drizzle:generate:todos`.
3. Review the generated SQL.
4. Commit the migration files.
5. Deploy staging.
6. Test staging.
7. Deploy production.

The staging and production databases are separate, so the same migration
history is applied independently to each environment.

Do not copy existing production data into staging or development.

## What `.dev.vars` Files Do

Wrangler local development uses `.dev.vars` files for local variables and
secrets.

The project uses:

- `.dev.vars` for development.
- `.dev.vars.staging` for staging simulation.
- `.dev.vars.production` for production simulation.

The actual files are ignored by Git. The `.example` files are safe templates:

```powershell
Copy-Item .dev.vars.staging.example .dev.vars.staging
Copy-Item .dev.vars.production.example .dev.vars.production
```

These files currently provide local CORS origins. Never put real passwords,
tokens, or API keys in a `.example` file.

Remote environments should use Cloudflare secrets, not `.dev.vars`.

## Git Branches

The repository currently has branches:

- `main`: production-ready code.
- `develop`: active development.
- `staging`: release testing.

The `develop` and `staging` branches are also available on GitHub through
`origin`. The current working tree has uncommitted changes, so those changes
have not been pushed yet.

Before pushing new work, review and commit the intended changes:

```powershell
git status
git add .
git commit -m "Describe the changes"
git push -u origin develop
git push -u origin staging
```

Do not push without reviewing the changes.

The usual flow is:

```text
feature/* -> develop -> staging -> main
```

## Safe Beginner Sequence

1. Stay on `develop`.
2. Create a feature branch.
3. Run `npm run dev`.
4. Test on `http://192.168.10.203:5500`.
5. Run typecheck, lint, and tests.
6. Commit and push the feature branch.
7. Merge the feature into `develop`.
8. Merge approved `develop` changes into `staging`.
9. Run staging dry-run and deploy staging.
10. Test staging.
11. Merge staging into `main`.
12. Run production dry-run.
13. Deploy production only with approval.

Never run `npm run deploy:production` simply because you pushed to `develop`.

For a hands-on example, follow
[SMALL_CHANGE_RELEASE_GUIDE.md](SMALL_CHANGE_RELEASE_GUIDE.md).
