# Environment Separation

The Worker configuration has three explicit environments:

| Environment | Wrangler environment | Worker name |
| --- | --- | --- |
| Development | `dev` | `todo-platform-dev` |
| Staging | `staging` | `todo-platform-staging` |
| Production | `production` | `todo-platform-production` |

## Development

- Purpose: active coding and experimentation.
- Local state: `.wrangler/state/dev`.
- KV: `replace-with-development-kv-id`.
- R2: `replace-with-development-r2-bucket`.
- Queue: `replace-with-development-queue`.
- CORS: localhost and the existing local LAN frontend origin.
- Durable Object storage is local and isolated by the `dev` environment.

Before a remote development deployment, create a separate KV namespace, R2
bucket, and Queue and replace the placeholders.

The local CORS value is:

```text
http://localhost:5500,http://192.168.10.203:5500
```

## Staging

- Purpose: completed-feature release testing.
- Local state: `.wrangler/state/staging`.
- KV: `replace-with-staging-kv-id`.
- R2: `replace-with-staging-r2-bucket`.
- Queue: `replace-with-staging-queue`.
- CORS: `https://replace-with-staging-frontend.example`.
- Durable Object storage is isolated by the `todo-platform-staging` Worker.

Staging must never share mutable data with production.

For a remote staging frontend, replace the CORS placeholder with the exact
HTTPS frontend origin, for example:

```text
https://staging.todo.example.com
```

## Production

- Purpose: real users and real data.
- Local state: `.wrangler/state/production`.
- Existing KV value: `todo-app-kv`.
- Existing R2 bucket: `todo-test-bucket`.
- Existing Queue: `todo-background-jobs`.
- CORS: `https://replace-with-production-frontend.example`.
- Durable Object storage is isolated by the
  `todo-platform-production` Worker.

Verify the existing production resource IDs and names in the Cloudflare
dashboard before deploying. Do not assume that `todo-app-kv` or
`todo-test-bucket` is a production resource without verification.

For a remote production frontend, replace the CORS placeholder with the exact
HTTPS frontend origin, for example:

```text
https://todo.example.com
```

`ALLOWED_ORIGINS` is a browser CORS allow-list. It is not the Worker URL and
does not make a URL HTTPS. Local HTTP origins are appropriate only for local
development. Remote frontend origins should use HTTPS.

## Manual Setup Required

1. Create a separate development KV namespace and replace
   `replace-with-development-kv-id`.
2. Create a separate staging KV namespace and replace
   `replace-with-staging-kv-id`.
3. Create separate development and staging R2 buckets.
4. Create separate development and staging Queues.
5. Configure the staging frontend origin and replace the staging CORS
   placeholder.
6. Configure the production frontend origin and replace the production CORS
   placeholder.
7. Verify the existing production KV, R2, and Queue resources.

Use the Cloudflare dashboard or Wrangler resource commands to create resources.
Do not create or modify production resources during this cleanup.

## Durable Object Storage

Durable Object bindings do not use resource IDs. Isolation comes from separate
Worker names and separate remote/local storage. The same migration tags are
present in the top-level Wrangler configuration and are applied by the
targeted environment.

Do not copy existing DO storage into staging or production.

## Local State

The following commands use separate local persisted state:

```powershell
npm run dev
npm run dev:staging
npm run dev:production
```

Local Wrangler development does not deploy or modify remote resources.

## Secrets

No application secret is currently used by the source code. Keep secrets in
ignored `.dev.vars` files for local development and use Cloudflare secrets for
remote environments. Never put real secrets in source control.

Local environment files are:

- `.dev.vars` for development.
- `.dev.vars.staging` for staging simulation.
- `.dev.vars.production` for production simulation.

The `.example` files are templates. The actual `.dev.vars*` files are ignored
by Git. They are used only by local Wrangler commands.

## Safe Deployment Sequence

```powershell
npx wrangler deploy --dry-run --env staging
npm run deploy:staging
npx wrangler deploy --dry-run --env production
npm run deploy:production
```

Production deployment is intentionally explicit and should require approval.
