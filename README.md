# MESA Supplier Desk (v18)

Supplier directory, live operational analytics, compliance flags, operation feedback, a task
tracker (intake → costing → quotation → approval → work orders → task start) and a branded PDF
quotation builder for MESA operations.

**Stack:** Next.js 16.5.3 (App Router, React 19.3, Turbopack) · Tailwind CSS 4.3.5 · TypeScript ·
Turso/libSQL (SQLite) · private Vercel Blob · pdf-lib.

➡ **Deploying:** see [DEPLOY.md](./DEPLOY.md).

## Run locally

```bash
npm install
cp .env.example .env.local     # then set SESSION_SECRET and SETUP_TOKEN (openssl rand -base64 32)
npm run db:migrate             # creates ./local.db
npm run dev                    # http://localhost:3000/setup to create the first admin
```

Locally, with no `BLOB_READ_WRITE_TOKEN`, uploads are stored in `./.local-storage`.

In local development, completing `/![alt text](image.png)` also creates a view-only test account
(`demo` / `demo`). This account is never created in production.

Supplier contacts and verified document expiry dates can be maintained from each supplier's
country page. Expiry reminders are sent daily at 08:00 UTC for documents due in 90, 60, 30 and
10 days. Configure Resend and the reminder recipient as described in [DEPLOY.md](./DEPLOY.md).
The app does not extract dates from linked OneDrive files; verify each date against the source
document before saving it.

## Project layout

```
src/
  app/
    (desk)/            Authenticated pages (shared header in layout.tsx)
      page.tsx           Home
      analytics/         Supplier, request, compliance and feedback insights
      countries/         Directory by country (+ live filter)
      assistant/         "Ask MESA" plain-language search
      compliance/        Missing / expired document flags
      feedback/          Operation feedback + attachments
      tasks/             Task tracker (request form, 7-step workflow)
      quotation/         Quotation builder, preview, PDF generator
      accounts/ password/
    api/               JSON API (same routes and behaviour as the original worker)
    mcp/route.ts       Tool endpoint for Vendor Docs sync (Bearer token)
    login/ setup/      Server Actions; logout/ route handler
  lib/                 db, session/crypto, storage, suppliers, tasks, accounts, types
  proxy.ts             Same-origin check for state-changing API calls
db/migrations/         SQL migrations (unchanged from v17)
scripts/migrate.mjs    Migration runner
```

## What changed from v177

| Area            | v17 (worker)                                                             | v18                                                                                                             |
| --------------- | ------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------- |
| Runtime         | Single worker file with HTML pages embedded as strings by a build script | Next.js App Router: server components fetch data directly, client components only where there is interaction    |
| UI              | ~80 KB of hand-written CSS and DOM-building scripts                      | React + Tailwind 4 design tokens (`globals.css`), same MESA look, responsive                                    |
| Database        | Cloudflare D1                                                            | Turso (libSQL): same SQLite SQL and schema, so the migrations are unchanged                                     |
| Supplier import | ~250 sequential queries                                                  | One atomic batch (all-or-nothing)                                                                               |
| Files           | R2 bucket                                                                | Private Vercel Blob; browsers upload directly, so the 10 MB limit still works under Vercel's 4.5 MB request cap |
| PDF library     | 524 KB pdf-lib inlined into the page on every load                       | `pdf-lib` npm package, loaded only when "Download PDF" is clicked                                               |
| Dead code       | `supplier-desk.html` (737 KB) embedded but never served                  | Removed                                                                                                         |
| MCP auth        | Trusted an `oai-authenticated-user-email` header                         | `Authorization: Bearer MCP_TOKEN` (the header could be forged outside the old host)                             |
| Setup           | Admin username/email hard-coded                                          | Pre-filled but editable on `/setup`                                                                             |
| Dates           | Browser-local only                                                       | Rendered in each viewer's time zone without hydration mismatches                                                |

Behaviour kept as-is: password hashing (PBKDF2-SHA256 ×100k, so existing hashes still verify),
8-hour signed session cookie, login rate limit (8 failures / 15 min), roles (admin / editor /
viewer), all validation rules, optimistic locking on tasks, the work-order `.doc`, and the PDF
layout.

Small fixes made along the way:

- An empty selling price is now rejected instead of being saved as USD 0.
- Creating an account with an existing username gives a clear message instead of a 500 error.
- The rejection note is entered inline instead of through a browser prompt.
- Forms clear after a successful save.
