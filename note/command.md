# Command Reference

Run backend commands from `workerd/`, frontend commands from `frontend/`,
and manager commands from `manager/`.

## Backend Commands

| Command | What it does |
| --- | --- |
| `npm ci` | Installs exact backend dependencies. |
| `npm run dev` | Runs development Worker on `0.0.0.0:8787` with isolated development state. |
| `npm run dev:staging` | Runs staging simulation on `0.0.0.0:8788` with separate state. |
| `npm run dev:production` | Runs production simulation on `0.0.0.0:8789` with separate state. |
| `npm run typegen` | Generates development Cloudflare binding types. |
| `npm run typecheck` | Generates types and runs strict TypeScript checking. |
| `npm run lint` | Runs the TypeScript compiler check. |
| `npm run test` | Runs Node tests. The current project has zero tests. |
| `npm run deploy:dev` | Deploys the `dev` Wrangler environment. |
| `npm run deploy:staging` | Deploys the `staging` Wrangler environment. |
| `npm run deploy:production` | Explicitly deploys the `production` environment. |
| `npm run drizzle:generate:todos` | Generates per-user Todo database migrations. |
| `npm run drizzle:generate:directory` | Generates `UserDirectory` migrations. |
| `npm run drizzle:generate:shard` | Generates `UserShard` migrations. |
| `npx wrangler deploy --dry-run --env dev` | Validates development configuration. |
| `npx wrangler deploy --dry-run --env staging` | Validates staging configuration. |
| `npx wrangler deploy --dry-run --env production` | Validates production configuration. |

Local staging and production simulations load environment-specific
`.dev.vars.staging` and `.dev.vars.production` files. Copy the examples when
needed:

```powershell
Copy-Item .dev.vars.staging.example .dev.vars.staging
Copy-Item .dev.vars.production.example .dev.vars.production
```

## Frontend Commands

| Command | What it does |
| --- | --- |
| `npm ci` | Installs frontend dependencies. |
| `npm run dev` | Serves frontend on `0.0.0.0:5500`. |
| `npm run dev:lan` | Same as `npm run dev`; explicit LAN alias. |
| `npx http-server -p 5500 -a 0.0.0.0` | Directly serves frontend on all interfaces. |

Local frontend environment selection:

| URL | API and WebSocket port |
| --- | --- |
| `http://192.168.10.203:5500` | 8787 development |
| `http://192.168.10.203:5500/?env=staging` | 8788 staging |
| `http://192.168.10.203:5500/?env=production` | 8789 production |

## Manager Commands

Run from `manager/`.

| Command | What it does |
| --- | --- |
| `npm run start` | Starts development backend and frontend manager. |
| `npm run start:dev` | Starts development backend and frontend manager. |
| `npm run start:staging` | Starts local staging backend and frontend manager. |
| `npm run start:production` | Starts local production simulation and frontend manager. |
| `npm run test` | Checks manager JavaScript syntax. |

The manager starts local processes only; it does not deploy.

## Git Commands

| Command | What it does |
| --- | --- |
| `git status` | Shows modified files and current branch. |
| `git branch --all` | Lists local and remote branches. |
| `git fetch origin` | Downloads remote branch updates. |
| `git switch develop` | Switches to development. |
| `git switch -c feature/my-change` | Creates a feature branch. |
| `git switch staging` | Switches to staging. |
| `git switch main` | Switches to production branch. |
| `git pull --ff-only origin develop` | Fast-forward updates development. |
| `git pull --ff-only origin staging` | Fast-forward updates staging. |
| `git pull --ff-only origin main` | Fast-forward updates production branch. |
| `git merge --no-ff develop` | Merges approved development into current branch. |
| `git merge --no-ff staging` | Merges approved staging into `main`. |
| `git add .` | Stages current changes. |
| `git commit -m "message"` | Creates a local commit. |
| `git push origin develop` | Pushes development changes. |
| `git push origin staging` | Pushes staging changes. |
| `git push origin main` | Pushes production-ready changes. |
| `git revert <sha>` | Creates a safe rollback commit. |

Do not run `git reset --hard` or `git push --force`.

## Full Workflow

See [DEPLOYMENT_BEGINNER_GUIDE.md](DEPLOYMENT_BEGINNER_GUIDE.md) for
beginner explanations and [DEPLOYMENT_WORKFLOW.md](DEPLOYMENT_WORKFLOW.md)
for the release checklist. For a hands-on small change exercise, read
[SMALL_CHANGE_RELEASE_GUIDE.md](SMALL_CHANGE_RELEASE_GUIDE.md).

## Production Build and Update Tests

For beginner instructions for creating the production package, read
[How to Build Todo Platform](../how%20to%20run%20build/README.md).

For a safe test of a small update using a separate test installation, read
[Test a Small Update Safely](../how%20to%20run%20build/TEST_SMALL_UPDATE.md).
