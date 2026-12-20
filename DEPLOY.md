# Deploying MESA Supplier Desk to Vercel

About 15 minutes. You need a GitHub account, a Vercel account, and Node.js 20.9+ locally.

---

## 1. Put the code on GitHub

```bash
cd mesa-supplier-desk
git init && git add . && git commit -m "MESA Supplier Desk v18 (Next.js 16)"
git branch -M main
git remote add origin https://github.com/<your-org>/mesa-supplier-desk.git
git push -u origin main
```

`.gitignore` already excludes `.env*`, the local database and local uploads. **Never commit `.env.local`.**

## 2. Create the Vercel project

1. In Vercel, click **Add New… → Project** and import the GitHub repository.
2. Vercel detects **Next.js** automatically. Leave the build settings at their defaults:
   - Build command `next build`, output handled by Vercel, install `npm install`.
3. Click **Deploy**. The first deploy builds without a database. `/setup` will show which
   database or app configuration is missing until steps 3–6 are complete; authenticated APIs
   will answer _"Site configuration incomplete"_. That is expected.

## 3. Add the database (Turso)

1. Open the project → **Storage** tab → **Create Database** (or **Browse Marketplace**) → **Turso Cloud**.
2. Pick a plan and a region close to your users (and close to the Vercel Functions region,
   see step 10), create the database and **connect it to this project** for all environments.
3. Vercel adds `TURSO_DATABASE_URL` and `TURSO_AUTH_TOKEN` automatically
   (check **Settings → Environment Variables**). The integration can create a separate
   `dpl-*` Turso branch for each Vercel deployment. A deployment branch is isolated from other
   deployments, so data written to it may not be present after the next deploy.
4. Choose the persistent database or long-lived branch that contains your real MESA users and
   data. In Vercel **Settings → Environment Variables**, add `MESA_TURSO_DATABASE_URL` and
   `MESA_TURSO_AUTH_TOKEN` for **Production** using that database's URL and auth token. The app
   uses these pinned values in Production and refuses to fall back to a `dpl-*` branch. Preview
   deployments can continue using the integration-provided `TURSO_*` variables.

Never point Production at `file:local.db`: serverless instances have temporary filesystems.
Before changing the pinned URL, verify the target database contains the existing users; do not
run `/setup` against a newly created or empty branch.

## 4. Add file storage (private Vercel Blob)

1. **Storage** tab → **Create** → **Blob**.
2. Set access to **Private**. _This cannot be changed later._ Feedback attachments, licences and
   headshots must not be publicly reachable.
3. Connect it to the project for all environments. Confirm `BLOB_READ_WRITE_TOKEN` now appears
   under **Settings → Environment Variables**. The app needs it to issue browser upload tokens.

## 5. Add the app secrets

**Settings → Environment Variables**, scope **Production** for the database and app secrets
(add the optional integration secrets to Preview only if needed):

| Name                      | Value                               | Notes                                                     |
| ------------------------- | ----------------------------------- | --------------------------------------------------------- |
| `MESA_TURSO_DATABASE_URL` | persistent Turso `libsql://` URL   | Required for Production; pin to the database containing your MESA data. |
| `MESA_TURSO_AUTH_TOKEN`   | Turso database auth token           | Required for Production; token for the pinned database.  |
| `SESSION_SECRET`          | output of `openssl rand -base64 32` | Signs login cookies. Changing it signs everyone out.      |
| `SETUP_TOKEN`             | output of `openssl rand -base64 32` | One-time code for `/setup`. Keep it private.              |
| `MCP_TOKEN`               | output of `openssl rand -base64 32` | Optional. Only if you use the `/mcp` sync endpoint.       |
| `CRON_SECRET`             | output of `openssl rand -base64 32` | Authenticates the scheduled compliance reminder endpoint. |
| `RESEND_API_KEY`          | Resend API key                      | Sends compliance reminder digests.                        |
| `COMPLIANCE_FROM_EMAIL`   | Verified sender address             | Must be verified with Resend.                             |
| `COMPLIANCE_NOTIFY_EMAIL` | Recipient email address             | Receives the reminder digest and supplier email drafts.   |

Mark them **Sensitive**.

## 6. Create the tables

Run the migrations once against the production database from your machine. Vercel's
`vercel env pull` does **not** export Sensitive values: it writes `[SENSITIVE]`
placeholders instead. Do not run migrations until the database URL and token in the
local env file are real values.

```bash
npm install
npm i -g vercel            # if you don't have the CLI
vercel login
vercel link                # select the project you created
```

In Turso, open the database connected to this Vercel project. Copy its database URL and create
a database auth token. Put those actual values in a local, gitignored `.env.production.local`:

```dotenv
MESA_TURSO_DATABASE_URL=libsql://your-stable-database-url
MESA_TURSO_AUTH_TOKEN=your-database-auth-token
```

Then run:

```bash
node --env-file-if-exists=.env.production.local scripts/migrate.mjs
```

Expected output: seven `applied 000x_….sql` lines. Re-running it later is safe (it only applies
new files in `db/migrations/`). Keep the local env file private and delete it when you no longer
need it. A database migration does not require a Vercel redeploy.

## 7. Reset a forgotten administrator password

If you can still sign in and know the current password, use **Password** in the app.
If you are locked out, run the local reset tool from the project root. It connects to the
database in `.env.production.local`, lists active admin usernames, asks you to confirm the
target, and prompts for the new password without displaying it.

```bash
npm run db:reset-admin
```

The password must be at least 14 characters. Make sure `.env.production.local` contains the real
Production `MESA_TURSO_DATABASE_URL` and `MESA_TURSO_AUTH_TOKEN` values, not Vercel's `[SENSITIVE]`
placeholders. Keep the file private and never commit or share it. A password reset updates the
database immediately; no redeploy is needed.

## 8. Redeploy

Environment variables only take effect on a new deployment:
**Deployments → ⋯ on the latest → Redeploy** (or push any commit).

For older Vercel projects, enable **Settings → Advanced → Skew Protection** and
**Settings → Environment Variables → Enable access to System Environment Variables**.
Skew Protection keeps Server Action requests on the deployment that served the page,
avoiding failures when a deployment changes while a page is still open. It is available
on Vercel Pro and Enterprise plans.

## 9. Create the administrator

1. Open `https://<your-project>.vercel.app/setup`.
2. Enter the `SETUP_TOKEN`, the admin username/email (pre-filled with the previous admin) and a
   password of at least 14 characters.
3. This creates the admin and loads the supplier directory snapshot (8 suppliers, 40 documents).
   `/setup` locks itself permanently once any user exists.
4. Sign in at `/login`, then create editor/viewer accounts under **Accounts**.

`SETUP_TOKEN` is a project environment variable, not a per-deployment value. Production is
pinned through `MESA_TURSO_DATABASE_URL` and `MESA_TURSO_AUTH_TOKEN`; it will refuse to use the
automatic deployment-specific `TURSO_*` branch variables. If `/setup` offers setup again, do not
bootstrap again: verify the pinned database is the one containing the original users.

## 10. Recommended settings

- **Functions region:** Settings → Functions → pick the region nearest your Turso database
  (every page queries the database, so keep them together).
- **Custom domain:** Settings → Domains. Session cookies are `Secure`, so the app must be served
  over HTTPS. Vercel handles that for you.
- **Deployment Protection:** if you enable Vercel Authentication on Production, all staff will
  also need Vercel accounts. Usually leave it off for Production, since the app has its own login.
- **Compliance reminders:** verify the sender domain in Resend, configure the three email
  variables and `CRON_SECRET`, then deploy. Vercel calls `/api/compliance/reminders` daily at
  08:00 UTC. The email is sent only for documents with recorded expiry dates and includes a
  ready-to-review renewal draft addressed to each supplier contact. The app cannot read dates
  from external OneDrive documents automatically; verify and save expiry dates in the supplier
  directory first.

## 11. If you use the MCP sync endpoint

The endpoint is now `https://<your-domain>/mcp` and requires the header
`Authorization: Bearer <MCP_TOKEN>`. The old host's `oai-authenticated-user-email` header is
**no longer trusted** because anyone could forge it on Vercel. Update whatever client calls the
`import_vendor_docs` / `create_mesa_account` tools to send the bearer token instead.

---

## Bringing data over from the previous host (optional)

If you need existing users, tasks and feedback rather than a fresh start:

1. **Database:** export the old D1 database as SQL (with Cloudflare's CLI:
   `wrangler d1 export <db-name> --remote --output dump.sql`; on other hosts use their export
   tool), then load it into Turso:
   ```bash
   turso db shell <your-turso-db> < dump.sql
   npm run db:migrate -- --baseline     # mark migrations as already applied
   ```
   Skip step 9 (`/setup`). Existing passwords keep working because the hashing scheme is unchanged.
2. **Files:** objects from the old R2 bucket must be copied into the Blob store **under the same
   keys** (`feedback/<uuid>`, `tasks/<id>/<uuid>`), e.g. with a short script that reads each key and
   calls `put(key, data, { access: 'private', addRandomSuffix: false })` from `@vercel/blob`.
3. Keep the same `SESSION_SECRET` only if you want existing sessions to survive (usually not needed).

---

## Troubleshooting

| Symptom                                                     | Fix                                                                                                   |
| ----------------------------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| "Site configuration incomplete"                             | Add the required Production `MESA_TURSO_*` variables and `SESSION_SECRET`, then **redeploy**.         |
| 500 errors right after deploy; logs mention `no such table` | Run step 6 (`npm run db:migrate`) against production.                                                 |
| "Document storage is unavailable"                           | No `BLOB_READ_WRITE_TOKEN`: connect the Blob store (step 4) and redeploy.                             |
| Uploads fail with a token or access error                   | The Blob store was created **Public**. Create a new **Private** store and reconnect it.               |
| Signed out immediately after login on a custom domain       | The site is being served over plain HTTP. Use the HTTPS URL.                                          |
| "Invalid origin" on saves                                   | A proxy or CDN in front of Vercel is rewriting the `Host` header. Serve the app directly from Vercel. |
| "Failed to find Server Action" after a deployment           | Refresh the page and retry. Enable Vercel Skew Protection (step 8) so open pages stay on their original deployment. |
| `/setup` offers setup again after a fresh page load | Do not bootstrap again. Verify the pinned `MESA_TURSO_*` variables point to the existing database with the admin row. |
| Setup says Production needs a stable Turso database | Add `MESA_TURSO_DATABASE_URL` and `MESA_TURSO_AUTH_TOKEN` for Production, pointing to the existing database/long-lived branch with your users; do not use a `dpl-*` branch. |
| `/setup` says "Invalid setup details"                       | The code must match `SETUP_TOKEN` exactly; redeploy after changing it.                                |

Logs: Vercel project → **Logs** (runtime errors are logged with their stack trace; users only see
"Request failed").
