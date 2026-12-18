# Small Change Release Guide: Local Develop -> Staging -> Production

This guide uses a small change in `workerd` as a practice exercise.

The example adds the current environment name to the health endpoint:

```json
{
  "success": true,
  "message": "API is healthy",
  "environment": "development"
}
```

The exercise tests the same source change in three local environments:

| Stage | Git branch | Wrangler environment | Local port |
| --- | --- | --- | --- |
| Development | `feature/*` or `develop` | `dev` | 8787 |
| Staging | `staging` | `staging` | 8788 |
| Production simulation | `main` | `production` | 8789 |

This guide does not deploy to Cloudflare.

Do not run:

```powershell
npm run deploy:staging
npm run deploy:production
```

The purpose of this exercise is to learn the Git branch flow and test all three
local Wrangler environments.

## Before Starting

The project currently has:

- `main`: production branch
- `develop`: active development branch
- `staging`: release-testing branch

Check your current state:

```powershell
git status
git branch --all
```

Do not discard existing uncommitted work.

The commands below assume the project root is:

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

The feature branch contains the change without affecting `develop`.

## Step 3: Make a Small Worker Change

Open:

```text
workerd/src/routes/api.ts
```

Find:

```ts
app.get("/api/health", (context) => {
  return context.json({
    success: true,
    message: "API is healthy",
  });
});
```

Change it to:

```ts
app.get("/api/health", (context) => {
  return context.json({
    success: true,
    message: "API is healthy",
    environment: context.env.APP_ENV,
  });
});
```

This change does not require a database migration.

## Step 4: Run the Development Worker

From `workerd/`:

```powershell
cd workerd
npm run dev
```

This starts a local development Worker on:

```text
http://192.168.10.203:8787
```

It does not deploy to Cloudflare.

## Step 5: Test Development Locally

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

If the response is wrong, edit the code and retry.

## Step 6: Run Development Checks

From `workerd/`:

```powershell
npm run typecheck
npm run lint
npm run test
```

The current test command has zero tests.

Do not run a deploy command in this exercise.

## Step 7: Commit and Push the Feature

Review the change:

```powershell
git status
git diff
```

Commit only the intended file:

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

The feature should now be on `develop`.

## Step 9: Test the Change in Local Staging

From `workerd/`:

```powershell
npm run dev:staging
```

This starts a local staging simulation on:

```text
http://192.168.10.203:8788
```

It uses separate local staging state.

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

For a frontend test:

```text
http://192.168.10.203:5500/?env=staging
```

The frontend sends API traffic to port `8788`.

## Step 10: Merge Develop Into the Staging Branch

After local staging passes:

```powershell
git switch develop
git pull --ff-only origin develop

git switch staging
git pull --ff-only origin staging

git merge --no-ff develop
git push origin staging
```

Do not merge directly into `main`.

## Step 11: Test the Same Change in Local Production Simulation

The local production simulation uses the `production` Wrangler environment,
but it is still a local server.

From `workerd/`:

```powershell
npm run dev:production
```

It listens on:

```text
http://192.168.10.203:8789
```

Test it:

```powershell
Invoke-RestMethod -Uri "http://192.168.10.203:8789/api/health"
```

Expected response:

```json
{
  "success": true,
  "message": "API is healthy",
  "environment": "production"
}
```

The important result is:

```text
"environment": "production"
```

This verifies the source with the production Wrangler environment and separate
local production state.

For a frontend test:

```text
http://192.168.10.203:5500/?env=production
```

The frontend sends API traffic to port `8789`.

## Step 12: Merge Staging Into Main

Only merge staging into `main` after local staging and local production
simulation checks pass.

```powershell
git switch staging
git pull --ff-only origin staging

git switch main
git pull --ff-only origin main

git merge --no-ff staging
git push origin main
```

Now `main` contains the approved source code.

The branch update is not a Cloudflare deployment.

## Step 13: Test Main with the Local Production Simulation

After switching to `main`, run the production simulation again:

```powershell
git switch main
cd workerd
npm run dev:production
```

Test:

```powershell
Invoke-RestMethod -Uri "http://192.168.10.203:8789/api/health"
```

Confirm:

```text
"environment": "production"
```

This is the final local check before a future real deployment.

## Step 14: Run the Full Local Checks

From `workerd/`:

```powershell
npm run typecheck
npm run lint
npm run test
```

For the frontend:

```powershell
cd frontend
npm run dev
```

Test all three frontend URLs:

```text
http://192.168.10.203:5500
http://192.168.10.203:5500/?env=staging
http://192.168.10.203:5500/?env=production
```

Confirm:

- Development uses port 8787.
- Staging uses port 8788.
- Production simulation uses port 8789.
- The API response environment matches the selected local environment.

## What If a Database Migration Is Needed?

The health example does not need a migration.

If your change modifies a Drizzle schema:

```powershell
npm run drizzle:generate:todos
npm run drizzle:generate:directory
npm run drizzle:generate:shard
```

Use only the command matching the schema changed.

Then:

1. Review the generated SQL.
2. Commit the migration files.
3. Test development.
4. Test staging.
5. Test production simulation.
6. Merge the approved source into `main`.

Do not copy production database data into development or staging.

## Local Environment Differences

The three local commands use separate persisted state:

| Command | Local state |
| --- | --- |
| `npm run dev` | `.wrangler/state/dev` |
| `npm run dev:staging` | `.wrangler/state/staging` |
| `npm run dev:production` | `.wrangler/state/production` |

The local state directories are separate.

The local commands do not modify remote Cloudflare resources.

## Safe Local Release Checklist

Before updating `main`:

- [ ] Change is on a feature branch.
- [ ] Development response is `"development"`.
- [ ] Typecheck passed.
- [ ] Lint passed.
- [ ] Tests passed or no tests were available.
- [ ] Feature was merged into `develop`.
- [ ] Staging response is `"staging"`.
- [ ] Local staging state was separate.
- [ ] Staging branch contains the approved change.
- [ ] Production simulation response is `"production"`.
- [ ] Local production state was separate.
- [ ] `staging` was merged into `main`.
- [ ] `main` was tested with the production simulation.

## What About Real Cloudflare Deployment?

The current exercise intentionally stops before Cloudflare deployment.

The deploy commands exist:

```powershell
npm run deploy:staging
npm run deploy:production
```

But they are not used in this local-learning exercise.

When you are ready to deploy later:

1. Configure separate Cloudflare staging resources.
2. Verify the production resources.
3. Run the appropriate deploy command deliberately.
4. Obtain release approval.

Do not run a deploy command simply because you pushed to `develop`.

## The Short Version

```text
feature branch
  -> local development test on 8787
  -> develop
  -> local staging test on 8788
  -> staging branch
  -> local production simulation on 8789
  -> main
  -> final local production simulation
```

The most important rule:

```text
All tests in this exercise run locally.
No deploy command is required.
```
