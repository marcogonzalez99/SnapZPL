# SnapZPL

**A drag-and-drop ZPL label editor for people who don't want to learn ZPL.**

Design Zebra (ZPL II) labels visually in the browser, bind dynamic placeholders
(e.g. `{{order_id}}`), and export the generated ZPL to push into your own WMS /
printer software.

> **This repo is a first-time-setup scaffold for a learning project.** It gives
> you a runnable Next.js + Prisma + Auth.js skeleton and the chosen toolbox
> installed. **The SnapZPL features themselves are yours to build** — the
> [TODO / build roadmap](#todo--build-roadmap) below lays them out with the key
> design constraints to honor, but not the implementation.

---

## What's in the scaffold (done)

- ✅ **Next.js 16** (App Router, TypeScript, Tailwind v4, ESLint, `src/` dir)
- ✅ **Prisma 7** initialized for **Supabase Postgres** — client singleton wired
  with the `@prisma/adapter-pg` driver adapter ([src/lib/prisma.ts](src/lib/prisma.ts))
- ✅ **Auth.js v5** wired with the Prisma adapter + database sessions, ready to
  boot ([src/auth.ts](src/auth.ts)) — add an OAuth provider and you can sign in
- ✅ The full toolbox installed (see [stack](#tech-stack))
- ✅ Tooling scripts (DB migrate/generate/studio, build runs `prisma generate`)

The Prisma schema currently holds **only the Auth.js models** (a required
contract for the adapter). Everything SnapZPL-specific is a TODO.

---

## Tech stack & what each piece is for

| Package | Role | Used by |
| --- | --- | --- |
| `next` | Framework: site, app, and backend route handlers | everything |
| `prisma` / `@prisma/client` / `@prisma/adapter-pg` / `pg` | DB schema, migrations, typed client → Supabase Postgres | data model, all server logic |
| `next-auth` (v5) / `@auth/prisma-adapter` | Authentication, sessions in our own DB | auth (wired) |
| `@supabase/supabase-js` | Supabase **Storage** client for logo/image assets | TODO: logos |
| `stripe` | Credit-pack checkout + webhooks | TODO: payments |
| `@dnd-kit/*` | Drag elements from palette onto the canvas | TODO: editor |
| `react-moveable` | Move / resize / rotate / snap placed elements | TODO: editor |
| `zustand` | Editor state, multi-select, undo/redo | TODO: editor |
| `zod` | Runtime validation (API inputs, document model) | TODO |
| `server-only` | Build-time guard to keep modules off the client | TODO: ZPL renderer |

> **Note on storage:** logos/images belong in **Supabase Storage**, never in
> Postgres. The DB only stores text/JSON, so the free-tier database size is plenty.

---

## Getting started

### 0. Prerequisites

- Node.js ≥ 20 (tested on v24), npm
- A free [Supabase](https://supabase.com) account

### 1. Install

```bash
npm install        # runs `prisma generate` automatically (postinstall)
cp .env.example .env
```

### 2. Set up Supabase

1. Create a project at [supabase.com/dashboard](https://supabase.com/dashboard)
   (pick a nearby region; save the database password).
2. **Project Settings → Database → Connection string** and copy two into `.env`:
   - `DATABASE_URL` → the **Transaction pooler** string (host contains `-pooler`,
     port **6543**). Ensure it ends with **`?pgbouncer=true`**. Used at runtime.
   - `DIRECT_URL` → the **direct** connection (port **5432**). Used by migrations.

### 3. Create the database tables

```bash
npm run db:migrate     # applies the Auth.js models to Supabase
```

### 4. Configure Auth.js

```bash
npx auth secret        # writes AUTH_SECRET into .env
```

Then enable **at least one** OAuth provider (the app boots without one, but you
can't sign in). Fastest is GitHub:

1. [github.com/settings/developers](https://github.com/settings/developers) →
   **New OAuth App**.
2. Homepage `http://localhost:3000`, callback
   `http://localhost:3000/api/auth/callback/github`.
3. Put the Client ID / secret into `AUTH_GITHUB_ID` / `AUTH_GITHUB_SECRET`.

(Google is pre-wired the same way via `AUTH_GOOGLE_ID` / `AUTH_GOOGLE_SECRET`.)

### 5. Run

```bash
npm run dev            # http://localhost:3000
```

You should be able to load the page and sign in. From here, start the roadmap.

---

## Available scripts

| Script | What it does |
| --- | --- |
| `npm run dev` | Start the dev server |
| `npm run build` | `prisma generate` + production build |
| `npm run db:migrate` | Create/apply a migration (dev) |
| `npm run db:deploy` | Apply migrations (prod / CI) |
| `npm run db:studio` | Open Prisma Studio |
| `npm run db:generate` | Regenerate the Prisma client |
| `npm run lint` | ESLint |

---

## TODO / build roadmap

This is the part you build, in roughly this order. Each step lists the key
**constraints** from the product design — honor these; they're the whole point.

### 1. Data model (Prisma)
Design the application models in [prisma/schema.prisma](prisma/schema.prisma),
then `npm run db:migrate`. Suggested entities: **Workspace, Label/Template,
TokenLedger, LabelExport** (plus Membership/Subscription later for teams).
- 🔑 The token pool belongs to the **Workspace, never the User** — even for a
  solo user. Auto-create a `Workspace` per user (Auth.js `events.createUser`) and
  expose the user id on the session (a `session` callback). Keeping this boundary
  now means the future team layer needs no migration.
- The `TokenLedger` is **append-only** (every grant/spend/refund is an immutable
  row; it doubles as the audit log). Consider a cached `creditBalance` column on
  `Workspace` so the atomic spend (step 4) can be a single conditional UPDATE.
- `LabelExport` records each paid export and **freezes the element signature**
  (step 5).

### 2. Editor (client)
Canvas + palette in `src/app/editor/`, state in `src/store/editor.ts`.
- `@dnd-kit` to drag elements from the palette; `react-moveable` for
  move/resize/rotate/snap; `zustand` for state, multi-select, undo/redo.
- Produce a **JSON document model** (elements, positions, sizes, dynamic bindings).
- Render a **live SVG preview from that JSON in the browser** — free, instant,
  and it **never produces ZPL**.

### 3. Server-only JSON → ZPL renderer
Put it in `src/server/zpl/` and start the file with `import "server-only"`.
- 🔑 **This is the entire paid product, and it must never reach the browser.** If
  generation logic ships to the client, one network-tab inspection means a
  customer never pays again — there is no print-volume backstop. The
  `server-only` import makes the build fail if any client code imports it.

### 4. Token ledger + atomic spend + export endpoint
`POST /api/export` — the single paid moment (one fast synchronous call; no job
queue, no bulk pipeline).
- 🔑 **Atomic spend:** decrement and generate in **one transaction** with a
  conditional update, e.g.
  `UPDATE "Workspace" SET balance = balance - :cost WHERE id = :id AND balance >= :cost`.
  Zero rows affected → reject (prevents double-spend / races).
- 🔑 **Idempotency** on the endpoint so a retried request can't double-charge
  (e.g. a unique `referenceId` on the ledger row).
- 🔑 Resolve the workspace from the **session**, never a client-supplied id.
- 🔑 **Rate-limit** this endpoint to prevent scraping/abuse.

### 5. Revision rule ("same label" vs. "new label")
- On paid export, **freeze the element signature** = the sorted (hashed) set of
  `elementId:type` onto the `LabelExport`.
- Editing text, moving/resizing, or changing bindings keeps the signature the
  same → **free re-export, forever**. Adding/removing an element changes it →
  must go through **"Save as new"** (forks a new label, fresh charge). Lock
  add/delete of elements on an already-paid label in the editor.

### 6. Stripe (credit packs)
`POST /api/stripe/checkout` (one-time payment) + `POST /api/stripe/webhook`.
- Pricing: **1 credit = $15**; Basic label = **1 credit**, Advanced = **2**;
  packs of **5 / 20 / 50** with a mild volume discount; **pack credits never
  expire**. (A `src/lib/credit-packs.ts` is a good home for these constants.)
- 🔑 **Credits are granted ONLY by the signature-verified webhook**
  (`checkout.session.completed`), idempotent on the Stripe event id — never on
  the client success redirect.
- Add `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `NEXT_PUBLIC_APP_URL` to
  `.env`. For local webhooks: `stripe listen --forward-to localhost:3000/api/stripe/webhook`.

### 7. Logos / image assets (Supabase Storage)
Upload to a Supabase Storage bucket (e.g. `label-assets`) and store only the URL
in Postgres. Add `NEXT_PUBLIC_SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`
(server-only), `SUPABASE_STORAGE_BUCKET` to `.env`. The ZPL renderer converts the
asset to `^GFA` at export time.

### 8. Free-tier polish
Soft cap on stored labels for accounts that have never purchased (5–10), lifted
permanently on first purchase. (Junk-account control — storage is effectively
free; designing/storing labels is free, exporting is the paid moment.)

### Out of scope (cut on purpose for the MVP)
Teams / seats / roles, the shared-library subscription layer, SSO, audit log,
API access, monorepo, standalone API service, job queue.

---

## Deploying to Vercel

1. Push to GitHub and import the repo in Vercel.
2. Set the same env vars from `.env` in the Vercel project.
3. Keep `DATABASE_URL` pointed at the Supabase **pooler** — serverless functions
   open many short-lived connections, and a paid export must never wait on a cold
   start.
