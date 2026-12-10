# REST API reference (v1)

Base URL: `http://localhost:4000/api/v1` (configurable via `API_URL`).

All responses use the envelope:

```json
{ "success": true, "data": ..., "meta": { "page": 1, "limit": 20, "total": 0 } }
{ "success": false, "error": { "code": "...", "message": "...", "details": ... } }
```

Authenticated endpoints accept `Authorization: Bearer <accessToken>` or the `access_token` HTTP-only cookie.

## Public

| Method | Path | Purpose |
| --- | --- | --- |
| GET | `/products` | Chatbot products with monthly/yearly plans |
| GET | `/products/:slug` | One product |
| GET | `/chat/config/:chatbotId` | Widget appearance for the verified request origin |
| POST | `/chat/message` | `{ chatbotId, sessionId, message, pageUrl?, visitorName?, visitorEmail? }` — website Q&A only |
| POST | `/chat/handoff` | Creates/reopens the visitor's single expert session. Does not create a second session on repeat calls. |
| POST | `/chat/live-message` | Visitor message for an existing expert session. Reuse an optional UUID `clientMessageId` when retrying. |
| GET | `/chat/messages` | `?chatbotId=&after=&history=1` with `Authorization: Bearer <visitor session ID>`. Pass the last message ID as `after` to resume polling. |
| POST | `/payments/webhook` | Razorpay signed webhook (raw body + `x-razorpay-signature`) |

Public widget session IDs use `visitor-` followed by 32 hexadecimal characters generated from browser cryptographic randomness. Production widget routes authorize the Origin or Referer host against the chatbot’s verified domains.

## Auth

| Method | Path | Purpose |
| --- | --- | --- |
| POST | `/auth/register` | `{ email, password, name, businessName?, businessCategory? }` |
| POST | `/auth/login` | `{ email, password }` → `{ user, accessToken }` |
| POST | `/auth/refresh` | Rotates refresh token (body or cookie) |
| POST | `/auth/logout` | Revokes refresh token |
| GET | `/auth/me` | Current user + businesses |
| POST | `/auth/verify-email` | `{ token }` |
| POST | `/auth/forgot-password` | `{ email }` |
| POST | `/auth/reset-password` | `{ token, password }` |

## Customer (requires CUSTOMER role)

| Method | Path | Purpose |
| --- | --- | --- |
| GET/POST | `/businesses` | Business settings |
| GET/PUT/DELETE | `/businesses/:businessId` | Business settings |
| GET | `/chatbots/stats/overview` | Dashboard counters |
| GET/POST | `/chatbots` | Chatbot instances |
| GET/PUT/DELETE | `/chatbots/:chatbotId` | Chatbot instance |
| GET/POST | `/chatbots/:chatbotId/domains` | Allowed domains |
| POST/DELETE | `/chatbots/:chatbotId/domains/:domainId/verify` etc. | Domain verification/removal. Successful verification starts a crawl/index of that verified site. |
| GET/POST | `/knowledge/chatbots/:chatbotId/sources` | Knowledge sources / manual text |
| POST | `/knowledge/chatbots/:chatbotId/reindex` | Re-index all sources |
| DELETE/POST | `/knowledge/sources/:sourceId` and `/retry` | Source management |
| GET | `/knowledge/sources/:sourceId/download` | Download uploaded file |
| POST | `/knowledge/documents/upload` | multipart: `chatbotId`, `file` (PDF/TXT/DOCX/CSV, 10 MB) |
| POST | `/knowledge/crawler/start` | `{ chatbotId, url, maxPages?, maxDepth?, pageUrls? }` |
| GET | `/knowledge/crawler/jobs` | Crawl progress |
| POST | `/knowledge/crawler/jobs/:jobId/retry-failed` | `{ chatbotId }` — retry only failed pages |
| GET/DELETE | `/conversations` and `/conversations/:id` | The inbox defaults to `conversationType=expert`. Use `conversationType=ai` for read-only AI Q&A history or `all` for both. |
| POST | `/conversations/:id/reply` | Send an owner reply to an existing expert conversation. |
| GET/POST | `/conversations/by-session` and `/conversations/by-session/reply` | Read or reply to an existing expert conversation using its chatbot and visitor session IDs. |
| GET | `/subscriptions` and `/subscriptions/billing` | Subscription, usage, payments |
| POST | `/subscriptions/checkout` | `{ planId, isUpgrade? }` → Razorpay subscription options |
| POST | `/subscriptions/verify` | `{ subscriptionId, paymentId, signature }` |
| POST | `/subscriptions/:subscriptionId/cancel` | Cancel |
| GET | `/payments` | Payment history |
| GET | `/usage` | Limits and current-period usage |

## Super admin

`/admin/overview`, `/admin/users`, `/admin/businesses`, `/admin/chatbots`, `/admin/products`,
`/admin/plans`, `/admin/subscriptions`, `/admin/payments`, `/admin/ai-usage`, `/admin/ai-providers`,
`/admin/conversations`, `/admin/knowledge-jobs`, `/admin/crawler-jobs`, `/admin/settings`.
Admin product/plan validation is applied on POST/PUT only.
