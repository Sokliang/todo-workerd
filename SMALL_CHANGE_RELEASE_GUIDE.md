# Small Change Release Guide: Develop -> Staging -> Production

This guide uses a small change in `workerd` as a practice exercise.

The example adds the current environment name to the health endpoint:

```json
{
  "success": true,
  "message": "API is healthy",
  "environment": "development"
}
```

The purpose is to prove that the same source change moves through:

```text
feature branch -> develop -> staging -> main -> production
```

No production data is copied into development or staging.

## Before Starting

Current project branches:

- `main`: production-ready code
- `develop`: active development
- `staging`: release testing

Check the current branch and pending changes:

```powershell
git status
git branch --all
```

If there are existing uncommitted changes that belong to another task, do not
discard them. Commit them separately or save them with `git stash`.

The commands below assume that the project root is:

```text
C:\Users\ASUS\Desktop\AR\Work\todo-clean
```

## Step 1: Start From Develop

```powershell
git switch develop
git pull --ff-only origin develop
```

You should now be on `develop`.

## Step 2: Create a Feature Branch

```powershell
git switch -c feature/health-environment
```

This creates a separate branch for the small change.

## Step 3: Make the Small Worker Change

Open:

```text
workerd/src/routes/api.ts
```

Find the `/api/health` route:

```ts
app.get("/api/health", (context) => {
  return context.json({
    success: true,
    message: "API is healthy",
  });
});
```

Add the environment:

```ts
app.get("/api/health", (context) => {
  return context.json({
    success: true,
    message: "API is healthy",
    environment: context.env.APP_ENV,
  });
});
```

This is a small change that can be tested in every environment.

## Step 4: Run the Development Worker

From `workerd/`:

```powershell
cd workerd
npm run dev
```

The development Worker listens on:

```text
http://192.168.10.203:8787
```

The command does not deploy to Cloudflare.

## Step 5: Test the Change Locally

In another PowerShell window:

```powershell
Invoke-RestMethod -Uri "http://192.168.10.203:8787/api/health"
```

Expected response:

```json
{
  "success": true,
  "message": "API is healthy",
  "environment": "development"
}
```

The important result is:

```text
"environment": "development"
```

If the response is wrong, edit the code and retry.

## Step 6: Run the Development Checks

From `workerd/`:

```powershell
npm run typecheck
npm run lint
npm run test
```

The current test command has zero tests, so it reports no test failures.

Run a development configuration dry-run:

```powershell
npx wrangler deploy --dry-run --env dev
```

Do not run `npm run deploy:dev` unless you intentionally want a remote
development deployment.

## Step 7: Commit and Push the Feature

Review the change:

```powershell
git status
git diff
```

Commit only the intended files:

```powershell
git add workerd/src/routes/api.ts
git commit -m "Add environment to health response"
git push -u origin feature/health-environment
```

Open a GitHub pull request:

```text
feature/health-environment -> develop
```

After review, merge the pull request into `develop`.

## Step 8: Update the Local Develop Branch

```powershell
git switch develop
git pull --ff-only origin develop
```

The health change should now be on `develop`.

## Step 9: Test the Same Change in Local Staging

This first staging test is only a local simulation.

From `workerd/`:

```powershell
npm run dev:staging
```

The local staging Worker listens on:

```text
http://192.168.10.203:8788
```

Test it:

```powershell
Invoke-RestMethod -Uri "http://192.168.10.203:8788/api/health"
```

Expected response:

```json
{
  "success": true,
  "message": "API is healthy",
  "environment": "staging"
}
```

The important result is:

```text
"environment": "staging"
```

This proves the change works with the staging Wrangler environment and separate
local staging state.

To test through the frontend:

```text
http://192.168.10.203:5500/?env=staging
```

The frontend sends API traffic to port `8788`.

## Step 10: Merge Develop Into the Staging Branch

If using a GitHub pull request:

```text
develop -> staging
```

If merging locally:

```powershell
git switch develop
git pull --ff-only origin develop

git switch staging
git pull --ff-only origin staging

git merge --no-ff develop
git push origin staging
```

Do not merge directly into `main`.

## Step 11: Deploy to Remote Staging

Before a remote staging deployment, staging resources must be configured.
The current `wrangler.jsonc` contains staging placeholders for KV, R2, and
Queue. Replace those placeholders only with resources created for staging.

From `workerd/`:

```powershell
npx wrangler deploy --dry-run --env staging
npm run deploy:staging
```

The dry-run must show:

```text
todo-platform-staging
```

The deploy command sends the staging branch source code to the remote
`todo-platform-staging` Worker.

It does not deploy to production.

## Step 12: Test Remote Staging

Use the staging Worker URL shown by Wrangler or the staging custom domain.

Example:

```powershell
Invoke-RestMethod -Uri "https://todo-platform-staging.<subdomain>.workers.dev/api/health"
```

Verify:

- The response contains `"environment": "staging"`.
- Registration and login work.
- Todo create, update, delete, and reload work.
- WebSocket updates work.
- No production data appears.
- The staging Worker has staging KV, R2, and Queue resources.

If anything fails, fix it on a new feature branch and repeat the flow.

## Step 13: Merge Staging Into Main

Only do this after staging tests pass.

If using a GitHub pull request:

```text
staging -> main
```

If merging locally:

```powershell
git switch staging
git pull --ff-only origin staging

git switch main
git pull --ff-only origin main

git merge --no-ff staging
git push origin main
```

The `main` branch is the production branch.

## Step 14: Dry-Run Production

From `workerd/`:

```powershell
npx wrangler deploy --dry-run --env production
```

Check that the dry-run shows:

```text
todo-platform-production
```

Also verify:

- Production KV ID
- Production R2 bucket
- Production Queue
- Production frontend CORS origin
- Current Git branch is `main`

Do not continue if any target is uncertain.

## Step 15: Deploy Production

Production deployment requires an intentional command:

```powershell
npm run deploy:production
```

This deploys the source currently on `main` to:

```text
todo-platform-production
```

It does not deploy `develop` or `staging`.

## Step 16: Verify Production

Use the production Worker URL or custom domain:

```powershell
Invoke-RestMethod -Uri "https://todo-platform-production.<subdomain>.workers.dev/api/health"
```

Expected:

```json
{
  "success": true,
  "message": "API is healthy",
  "environment": "production"
}
```

Perform a small real-user smoke test:

- Login
- Create one Todo
- Update it
- Delete it
- Confirm WebSocket update
- Confirm the production frontend loads

Do not test destructive behavior using real production user data.

## What If a Database Migration Is Needed?

The health example does not require a migration.

If the change modifies a Drizzle schema:

```powershell
npm run drizzle:generate:todos
npm run drizzle:generate:directory
npm run drizzle:generate:shard
```

Use only the command matching the schema changed.

Then:

1. Review the generated SQL.
2. Commit the migration files.
3. Deploy staging.
4. Test the migrated staging database.
5. Merge to `main`.
6. Deploy production.

Never copy production database data into staging or development.

## Local Staging vs Remote Staging

There are two different meanings of "staging":

| Type | Command | Deployment |
| --- | --- | --- |
| Local staging simulation | `npm run dev:staging` | No |
| Remote staging deployment | `npm run deploy:staging` | Yes |

Use local staging for fast testing.

Use remote staging before production when you want to test the actual Cloudflare
bindings and remote Worker behavior.

## Safe Release Checklist

Before production:

- [ ] Change is on a feature branch.
- [ ] Local development test passed.
- [ ] Typecheck passed.
- [ ] Lint passed.
- [ ] Tests passed or no tests were available.
- [ ] Change was merged into `develop`.
- [ ] Local staging test passed.
- [ ] Remote staging test passed.
- [ ] Staging data was not copied from production.
- [ ] `staging` was merged into `main`.
- [ ] Production dry-run was reviewed.
- [ ] Production resources were verified.
- [ ] Release approval was received.

## Rollback

Do not use `git reset --hard` or force-push.

Revert the bad commit:

```powershell
git switch main
git pull --ff-only origin main
git revert <bad-commit-sha>
git push origin main
```

Then dry-run and redeploy production:

```powershell
cd workerd
npx wrangler deploy --dry-run --env production
npm run deploy:production
```

## The Short Version

```text
feature branch
  -> local development test
  -> develop
  -> local staging test
  -> staging branch
  -> remote staging deploy/test
  -> main
  -> production dry-run
  -> production deploy
```

The most important rule is:

```text
Pushing to develop never deploys production.
```
