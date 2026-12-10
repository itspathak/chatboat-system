# Chatbot SaaS

Multi-tenant AI chatbot platform: an Express/Prisma REST API, a standalone embeddable widget,
and Next.js customer/super-admin dashboards. Visitors chat from any website; the backend
enforces subscription, allowed-domain and usage rules before calling the AI provider.

> **Repository status:** `backend/` (REST API), `frontend/` (Next.js dashboard) and `widget/`
> are present, along with `docs/`, `.env.example` and `docker-compose.yml`. `backend/tests/`
> contains Vitest suites. `docs/IMPLEMENTATION-PLAN.md` is a planning document; its checkboxes
> are not kept in sync with the implementation.

## Architecture overview

```
Operations / customers ──> frontend/ (Next.js dashboard, marketing + admin UI)
                              │ REST calls with Bearer token / access_token cookie
                              ▼
Visitor website ──loads──> widget/build/widget.js (one <script>, Shadow DOM, no framework)
                              │ GET {API_BASE}/chat/config/{botId}
                              │ POST {API_BASE}/chat/message
                              ▼
                         Express API (/api/v1)
                         ├── auth / businesses / chatbots / domains
                         ├── knowledge: upload → storage (local | S3)
                         │                 extract → chunk → vector store
                         │                 (MySQL FULLTEXT | Qdrant)
                         ├── chat: RAG + OpenAI chat/embeddings + usage limits
                         ├── subscriptions: Razorpay checkout + signed webhooks
                         └── admin: products, plans, users, AI config, settings
                              │
                              ▼
                           MySQL 8 (Prisma)
```

The widget is deliberately generic: all tenant styling comes from the public config endpoint,
all state is in the shadow root or localStorage, and no AI keys or prompts are sent to the
browser. CORS reflects any origin because the API is embedded on third-party sites; the real
authorization check is the verified-domain check on `POST /chat/message`.

Full endpoint list: [`docs/API.md`](docs/API.md). Production guide:
[`docs/DEPLOYMENT.md`](docs/DEPLOYMENT.md). Widget install guide:
[`widget/README.md`](widget/README.md).

## Module map

| Path | Responsibility |
| --- | --- |
| `backend/src/app.ts` | Express app, Helmet/CORS/rate limits, `/health`, `/widget.js`, `/api/v1` mounts |
| `backend/src/server.ts` | DB connect, production secret check, pending-job resume, graceful shutdown |
| `backend/src/config/` | Env parsing, Prisma client, Pino logger with secret redaction |
| `backend/src/modules/auth/` | Register/login, JWT access + refresh cookies, verification, password reset |
| `backend/src/modules/businesses/`, `chatbots/` | Tenant-scoped businesses, bot instances, appearance, allowed domains |
| `backend/src/modules/products/` | Public catalogue and admin product/plan CRUD |
| `backend/src/modules/chat/` | Public widget config and RAG message endpoint |
| `backend/src/modules/knowledge/` | Manual sources, document upload, crawler, re-indexing |
| `backend/src/modules/conversations/`, `usage/` | Conversation history and plan-limit usage |
| `backend/src/modules/subscriptions/` | Entitlements, Razorpay checkout/verification/webhooks |
| `backend/src/modules/admin/` | Super-admin overview and settings, including AI provider cost config |
| `backend/src/modules/ai/` | Provider interface, OpenAI implementation, prompts |
| `backend/src/services/storage/` | Local filesystem and S3-compatible storage providers |
| `backend/src/services/vector/` | MySQL FULLTEXT and Qdrant vector-store adapters |
| `backend/src/jobs/queue.ts` | **In-memory** job queue (concurrency 2) with restart resume |
| `backend/prisma/` | Schema, committed initial migration and idempotent seed (admin, 6 products, 12 plans, settings) |
| `backend/tests/` | Vitest suites for auth, chat, tenant isolation, webhooks, knowledge and SSRF protections |
| `frontend/app/`, `frontend/components/`, `frontend/lib/` | Next.js 15 marketing, auth, customer and super-admin dashboards; API client uses `NEXT_PUBLIC_API_URL` |
| `widget/src/` | Vanilla TypeScript widget and shadow-root CSS; esbuild bundle in `widget/build/` |
| `widget/demo/index.html` | Local installation demo |
| `docs/` | API reference, deployment guide, implementation plan |

## Quick start

### Windows local (recommended, no Docker required)

From the project root in PowerShell:

```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\start-local.ps1
```

The script starts MySQL/MariaDB (XAMPP by default), the backend on `4000`, and the frontend on
`3000` in separate visible windows. Use `scripts\stop-local.ps1` to stop the app services.

Local development mode (`NODE_ENV != production` plus `MAIL_PROVIDER=console`) auto-verifies new
registrations and assigns the seeded `free-access-monthly` plan (₹0, high limits) as a real, active
subscription. `npm run prisma:seed` also backfills existing customers with the same free plan.
No payment is collected and no payment row is created. Set `AI_PROVIDER=local` (default when no
OpenAI key is present) for grounded answers from the knowledge base without an external API key.
Production still requires real email verification, Razorpay, and strong JWT secrets.

Allowed domains accept `example.com`, `www.example.com`, `https://example.com/path`,
`localhost:3000`, or `127.0.0.1:3000`; only the hostname is stored. In local development mode,
clicking **Verify** succeeds immediately because there is no public DNS for localhost. In this local
mode the widget is allowed on any host, so `localhost:8080`, `127.0.0.1:5500`, `file://`, or another
local page all work without the domain error. For real domains, add the displayed TXT record or
click **Use this token** and click **Verify** again. In production, add `*` as a verified domain to
allow the widget on any host.

Adding or creating a chatbot with a **real domain** also starts a background crawl of
`https://<domain>`; the pages become chat knowledge automatically. Client-rendered sites are
handled by reading the same-origin JS bundles when the HTML body is empty. Contact details found
on the site (email/phone) are saved on the business profile when those fields are blank, so
"how can I contact you?" works even without a manual knowledge entry. `localhost` is never fetched
from the server; it is only added as an allowed test host.

Every widget conversation is saved under **Dashboard → Conversations** (auto-refreshes every 5
seconds) with full message history and retrieved sources. **Dashboard → Chat** is a human-only
inbox: it lists only conversations where a visitor clicked **Talk to expert**, for the selected
chatbot (not just this browser's session), and auto-refreshes every 3 seconds. Select any visitor to
read their messages, then use **Send reply** — the reply lands in that exact visitor's widget,
wherever they are. Use the trash icon on a conversation to delete it, or **Clear all** to remove
every human chat for that chatbot at once.

A domain can be removed and added again without a duplicate-record error: the soft-deleted row is
revived and re-verified. Only one active row per domain exists; adding a different domain is still
allowed. Each real domain re-triggers the website crawl and retrains the chatbot knowledge.

Every message is tried against the crawled website first — identity, services, contact, links and
other site questions are answered by the AI. Only when the site has no answer does the bot show the
fallback and a **Talk to expert** button. One click connects them instantly — no
name or email form. From that point on the widget is a **human chat**: every follow-up message goes
to **Dashboard → Chat** instead of the AI (a "Sent to our team" note confirms delivery). An expert
types a reply there and clicks **Send reply**; the widget shows it as an **Expert** message within
~4 seconds. The handoff mode is remembered per session, so a page refresh keeps the human chat, and
a new session starts again with website Q&A. The widget header also has a **New chat** (circular
arrow) button: it clears the saved session/handoff mode and reloads, so AI answers start working
again immediately without clearing browser storage manually. When a new widget build is loaded, it
also detects its stored version and clears any old session/handoff state automatically, so visitors
stuck on an earlier human-mode bundle start with AI answers without manual cleanup. The bundle is
served with `no-cache` to prevent stale JavaScript.

If a visitor asks for a page link ("case studies page ka link bhejo", "services page URL"), the bot
returns the matching crawled page URL from the knowledge sources. Client-rendered sites keep their
router paths from the JS bundle, so each page gets its own link instead of only the homepage.

Super admins can use the same **Customer dashboard** to inspect and reply to conversations across
all tenants, and to manage domains/knowledge for any chatbot. A website crawl also enriches the
business profile (name, category, description, email, phone) from the crawled site, so questions
like "who are you" and "how can I contact you" are answered from the website rather than stale
placeholder data.

Retrieval answers come from the crawled website first: services, about, contact, pricing, projects
and location all read from the added domain. Contact questions prefer the site's own email/phone,
so a placeholder address from a form mock never leaks out. Questions the site cannot answer fall
back to the **Talk to expert** handoff.

### Manual / Docker

The backend reads `.env` from its **current working directory**, so run its scripts from
`backend/`. PowerShell users can use `Copy-Item .env.example .env` in place of `cp`.

```bash
# 1. Database
docker compose up -d mysql

# 2. Backend environment
cp .env.example backend/.env        # then fill OPENAI_API_KEY; use strong JWT secrets

# 3. Backend
cd backend
npm install
npm run prisma:generate
npm run prisma:migrate              # prisma migrate dev (local development)
npm run prisma:seed
npm run dev                         # http://localhost:4000

# 4. Widget bundle
cd ../widget
npm install
npm run build                       # widget/build/widget.js

# 5. Frontend dashboard (optional but recommended)
cd ../frontend
npm install
npm run dev                         # http://localhost:3000
```

Useful local URLs: `http://localhost:3000` (dashboard), `http://localhost:4000/health`,
`http://localhost:4000/api/v1/products`, `http://localhost:4000/widget.js`, and
`widget/demo/index.html` (serve it over HTTP and set `data-bot-id` to an ACTIVE bot).

The frontend reads `NEXT_PUBLIC_API_URL` in `frontend/lib/api.ts` and falls back to
`http://localhost:4000/api/v1`. Put it in `frontend/.env.local` for a non-local backend; Next.js
inlines it at build time. The backend's `APP_URL` should match the dashboard's public URL.

`npm run prisma:migrate` maps to `prisma migrate dev`; use `npm run prisma:deploy`
(`prisma migrate deploy`) for existing databases and production. Re-running `prisma:seed`
**resets the seeded admin password** because the seed upserts the password hash.

If the dashboard shows **"Checking your session…"** forever, a `404` on
`/_next/static/chunks/...`, or a runtime error like `Cannot find module './345.js'`, the dev
server's `.next` cache is stale (usually after running `npm run build` while `npm run dev` is still
running). `scripts/start-local.ps1` now clears `frontend/.next` automatically whenever it starts a
fresh frontend. If the frontend was already running, do
`scripts/stop-local.ps1` → `scripts/start-local.ps1` to apply it.

## Environment variables

Copy the root `.env.example` to `backend/.env`. Values below are read by
`backend/src/config/env.ts`; variables marked *(not in .env.example)* are supported by the code
but must be added manually.

| Variable | Default | Purpose |
| --- | --- | --- |
| `DATABASE_URL` | `mysql://chatbot:chatbot@localhost:3306/chatbot_saas` | Prisma MySQL connection (matches `docker-compose.yml`) |
| `JWT_SECRET` | dev placeholder | Access-token signing; production requires ≥32 chars and no `dev-` prefix |
| `JWT_REFRESH_SECRET` | dev placeholder | Refresh-token signing; same production rule |
| `JWT_ACCESS_TTL` | `15m` | Access-token lifetime |
| `JWT_REFRESH_TTL_DAYS` | `7` | Refresh-token lifetime in days |
| `COOKIE_DOMAIN` | unset | Optional domain for auth cookies |
| `COOKIE_SECURE` | `true` in production | Send cookies only over HTTPS |
| `APP_URL` | `http://localhost:3000` | Frontend URL |
| `API_URL` | `http://localhost:4000/api/v1` | API URL advertised to clients |
| `WIDGET_URL` | `http://localhost:4000/widget.js` | Public widget bundle URL |
| `PUBLIC_API_BASE_URL` | falls back to `API_URL` | Public API base for generated snippets |
| `PORT` | `4000` | API listen port |
| `NODE_ENV` *(not in .env.example)* | `development` | `production` triggers secret assertions and info-level logs |
| `LOG_LEVEL` | `info` in prod, `debug` otherwise | Pino minimum level |
| `NEXT_PUBLIC_API_URL` *(frontend-only, not in .env.example)* | `http://localhost:4000/api/v1` | API base compiled into the Next.js frontend; set in `frontend/.env.local` |
| `AI_PROVIDER` | `local` when no `OPENAI_API_KEY` | `local` (grounded retrieval) or `openai` |
| `OPENAI_API_KEY` | empty | Required only when `AI_PROVIDER=openai` |
| `OPENAI_CHAT_MODEL` | `gpt-4o-mini` | Default chat model |
| `OPENAI_EMBEDDING_MODEL` | `text-embedding-3-small` | Default embedding model |
| `AI_TIMEOUT_MS` | `30000` | Per-request timeout passed to OpenAI calls |
| `AI_MAX_RETRIES` | `2` | Extra attempts for 5xx/429/timeouts (exponential backoff) |
| `VECTOR_PROVIDER` | `mysql-fulltext` | `mysql-fulltext` or `qdrant` |
| `VECTOR_ENDPOINT` | unset | Required when `VECTOR_PROVIDER=qdrant` |
| `VECTOR_COLLECTION` | `chatbot_knowledge` | Pre-created Qdrant collection name |
| `VECTOR_API_KEY` | unset | Optional Qdrant `api-key` header |
| `RAZORPAY_KEY_ID` | empty | Razorpay key; checkout is disabled without it |
| `RAZORPAY_KEY_SECRET` | empty | Checkout/payment signature verification |
| `RAZORPAY_WEBHOOK_SECRET` | empty | Verifies `x-razorpay-signature` on raw webhook body |
| `SUBSCRIPTION_GRACE_PERIOD_DAYS` | `3` | Access days after a failed payment |
| `STORAGE_PROVIDER` | `local` | `local` or `s3` (S3-compatible endpoints supported) |
| `STORAGE_LOCAL_DIR` | `./storage` | Local upload directory (relative to backend cwd) |
| `STORAGE_BUCKET` | empty | S3 bucket |
| `STORAGE_REGION` | `ap-south-1` | S3 region |
| `STORAGE_ENDPOINT` | unset | Custom endpoint; enables path-style addressing |
| `STORAGE_ACCESS_KEY` / `STORAGE_SECRET_KEY` | empty | S3 credentials |
| `STORAGE_PUBLIC_BASE_URL` | unset | Parsed in config but currently unused; downloads stream through the authenticated API |
| `MAIL_PROVIDER` | `console` | `console` (logs links) or `smtp` |
| `SMTP_HOST` / `SMTP_PORT` | empty / `587` | SMTP server |
| `SMTP_USER` / `SMTP_PASSWORD` | empty | SMTP credentials |
| `MAIL_FROM` | `no-reply@example.com` | Verification/reset sender |
| `CRAWLER_MAX_PAGES` | `50` | Default crawl page cap |
| `CRAWLER_MAX_DEPTH` | `3` | Default crawl depth |
| `CRAWLER_REQUEST_DELAY_MS` | `500` | Politeness delay between requests |
| `CRAWLER_TIMEOUT_MS` | `15000` | Per-request crawler timeout |
| `SEED_ADMIN_EMAIL` *(seed only)* | `admin@chatbot-saas.local` | Seeded super-admin email |
| `SEED_ADMIN_PASSWORD` *(seed only)* | `Admin@12345` | Seeded super-admin password |

## Tests

```bash
cd backend  && npm test          # vitest run (auth/chat/tenant/webhook/knowledge/pure suites)
cd backend  && npm run typecheck # tsc --noEmit
cd frontend && npm run typecheck
cd frontend && npm run build     # Next.js production build
cd widget   && npm run typecheck
cd widget   && npm run build     # verifies the distributable bundle
```

`npm run test:watch` in `backend/` is available for local iteration.

## Admin login and Razorpay plans

The seed creates a super-admin:

- Email: `admin@chatbot-saas.local`
- Password: `Admin@12345`

Override with `SEED_ADMIN_EMAIL` / `SEED_ADMIN_PASSWORD` before seeding, and change the password
immediately outside local development. Re-running the seed restores the seed password.

Customers must verify their email (link sent by the configured mail provider) before checkout is
allowed. Verification is not required to configure a chatbot.

The seed also creates 6 products with 12 monthly/yearly plans, but **no `razorpayPlanId`**.
Checkout fails with `This plan is not yet configured for Razorpay` until an admin sets it:

1. Create matching plans in Razorpay (Dashboard or the `createRazorpayPlan` helper in
   `backend/src/modules/subscriptions/razorpay.ts`). The helper converts `amount` to paise, so a
   plan priced `1499` INR must be `149900` paise in Razorpay; use `period: monthly|yearly`,
   `interval: 1` and currency `INR`.
2. Log in as admin, get an `accessToken` from `POST /api/v1/auth/login`, then set the ID with
   `PUT /api/v1/admin/plans/:id` and a body containing `razorpayPlanId` (the plan schema allows
   it). Keep `price`, `currency` and `billingCycle` in sync with Razorpay.
3. Configure `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET` and `RAZORPAY_WEBHOOK_SECRET`, and point the
   Razorpay webhook at `https://<api-domain>/api/v1/payments/webhook` (details in
   [`docs/DEPLOYMENT.md`](docs/DEPLOYMENT.md)).

## AI, vector and storage providers

- **AI:** `AI_PROVIDER=local` uses deterministic hashed embeddings and answers assembled only from
  retrieved knowledge excerpts and explicit business profile fields; it needs no key or network.
  `AI_PROVIDER=openai` calls OpenAI with `OPENAI_API_KEY`; chat uses `OPENAI_CHAT_MODEL` unless a bot
  overrides `aiConfig.model`, and embeddings use `OPENAI_EMBEDDING_MODEL`. The seeded
  `AiProviderConfig` record supplies cost-per-million-token values for usage estimates; admins can
  update it via `GET/PUT /api/v1/admin/ai-providers`.
- **Vectors:** default `mysql-fulltext` needs no extra service. `VECTOR_PROVIDER=qdrant` requires
  `VECTOR_ENDPOINT` and a pre-created collection named by `VECTOR_COLLECTION` whose vector size
  matches the embedding model; `VECTOR_API_KEY` is optional.
- **Storage:** `local` writes to `STORAGE_LOCAL_DIR` (ephemeral unless the volume is persisted).
  `STORAGE_PROVIDER=s3` uses the AWS SDK with `STORAGE_BUCKET`, `STORAGE_REGION`, credentials and
  an optional S3-compatible `STORAGE_ENDPOINT` (which switches to path-style addressing). Uploads
  are capped at 10 MB; supported formats are PDF/TXT/DOCX/CSV.

## Data retention

Conversations are deleted automatically after `conversation.retentionDays` (seeded as 365,
checked at startup and daily). Set the value to `0` via `PUT /api/v1/admin/settings` to disable
automatic cleanup. Customers can also delete individual conversations through
`DELETE /api/v1/conversations/:id`.

## Deployment

See [`docs/DEPLOYMENT.md`](docs/DEPLOYMENT.md) for production builds, migrations, TLS, domains,
webhooks, S3, logging, backups, health checks, scaling and the security checklist.
