# Development -> Staging -> Production Deployment Workflow

This project uses three separate release stages:

| Stage | Git branch | Wrangler environment | Worker | Local port |
| --- | --- | --- | --- | --- |
| Development | `develop` or `feature/*` | `dev` | `todo-platform-dev` | 8787 |
| Staging | `staging` | `staging` | `todo-platform-staging` | 8788 |
| Production | `main` | `production` | `todo-platform-production` | 8789 |

Development must never deploy to production. Staging and production use
different Cloudflare resources and must never share mutable application data.

For beginner explanations of URLs, CORS, migrations, `.dev.vars`, and
commands, read [DEPLOYMENT_BEGINNER_GUIDE.md](DEPLOYMENT_BEGINNER_GUIDE.md).

## One-Time Branch Setup

Run from the project root.

```powershell
git switch main
git pull --ff-only origin main

git switch -c develop
git push -u origin develop

git switch main
git switch -c staging
git push -u origin staging

git switch develop
```

If `develop` or `staging` already exists:

```powershell
git switch develop
git pull --ff-only origin develop
```

## Development Workflow

Create a feature branch:

```powershell
git switch develop
git pull --ff-only origin develop
git switch -c feature/my-change
```

Start development:

```powershell
cd workerd
npm ci
npm run dev
```

Start the frontend:

```powershell
cd frontend
npm ci
npm run dev
```

Development URLs:

- Frontend: `http://192.168.10.203:5500`
- API: `http://192.168.10.203:8787`

Another device on the same private network opens:

```text
http://192.168.10.203:5500
```

The frontend uses the current hostname and development port 8787.

Validate:

```powershell
cd workerd
npm run typecheck
npm run lint
npm run test
npx wrangler deploy --dry-run --env dev
```

Commit and push:

```powershell
git add .
git status
git commit -m "Describe the feature"
git push -u origin feature/my-change
```

Open a pull request to `develop`. Do not deploy production during feature
development.

## Merge Development Into Staging

```powershell
git switch develop
git pull --ff-only origin develop
git switch staging
git pull --ff-only origin staging
git merge --no-ff develop
git push origin staging
```

Deploy staging:

```powershell
cd workerd
npx wrangler deploy --dry-run --env staging
npm run deploy:staging
```

For local staging simulation:

```powershell
npm run dev:staging
```

Open:

```text
http://192.168.10.203:5500/?env=staging
```

This connects to `http://192.168.10.203:8788`.

Test registration, login, Todo CRUD, WebSocket updates, cookies, and correct
`APP_ENV=staging`. Do not copy production data into staging.

## Merge Staging Into Production

```powershell
git switch staging
git pull --ff-only origin staging
git switch main
git pull --ff-only origin main
git merge --no-ff staging
git push origin main
```

Production deployment is intentionally explicit:

```powershell
cd workerd
npx wrangler deploy --dry-run --env production
npm run deploy:production
```

For a local production simulation:

```powershell
npm run dev:production
```

Open:

```text
http://192.168.10.203:5500/?env=production
```

This connects to `http://192.168.10.203:8789`.

Before production deployment:

1. Confirm `git switch main`.
2. Confirm the production dry-run shows `todo-platform-production`.
3. Confirm production KV, R2, and Queue IDs.
4. Confirm the production CORS origin.
5. Obtain release approval.

## GitHub Protection Recommendations

- Require pull requests before merging to `staging` and `main`.
- Require validation checks before merging.
- Require review approval for `main`.
- Prevent direct pushes to `main`.
- Do not configure automatic production deployment.

Repository:

```text
https://github.com/Sokliang/todo-workerd.git
```

## Rollback

Do not use destructive reset or force-push.

```powershell
git switch main
git pull --ff-only origin main
git revert <bad-commit-sha>
git push origin main
```

Then re-run:

```powershell
cd workerd
npx wrangler deploy --dry-run --env production
npm run deploy:production
```

## Safety Rules

- `npm run dev` is local only and does not deploy.
- `npm run deploy:dev` deploys development resources only.
- `npm run deploy:staging` deploys staging resources only.
- `npm run deploy:production` requires an intentional command.
- Never use production resource IDs in development or staging.
- Never use staging or development resource IDs in production.
- Never copy production data into staging or development.
- Never commit `.dev.vars`, credentials, or secrets.
