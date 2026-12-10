# Implementation Plan

## Phase 0 — Foundation
- Monorepo skeleton: `backend/`, `frontend/`, `widget/`, `docs/`
- MySQL 8 + Prisma schema (all entities, enums, indexes, soft-delete fields)
- Env configuration, shared response/error conventions, logging, Docker Compose for MySQL

## Phase 1 — Auth & Authorization
- Registration, login, logout, refresh-token rotation, email verification, forgot/reset password
- JWT access tokens + HTTP-only cookies, bcrypt hashing
- Role guards (`SUPER_ADMIN`, `CUSTOMER`) and tenant ownership helpers

## Phase 2 — Tenant-safe core resources
- Businesses, chatbot products, plans
- Chatbot instances with strict `ownerId` scoping on every query
- Domains, appearance, AI config

## Phase 3 — Knowledge
- Website crawler (robots.txt, sitemap, SSRF protection, limits, retries, progress)
- Document upload (PDF/TXT/DOCX/CSV), text extraction, chunking, storage abstraction
- MySQL FULLTEXT retrieval + pluggable vector-store interface, embeddings

## Phase 4 — RAG chat engine
- Provider abstraction (OpenAI implementation, env-only keys)
- Category-specific prompts, security rules that customer instructions cannot override
- Usage limits, subscription checks, domain validation, rate limiting, conversation persistence

## Phase 5 — Billing
- Razorpay subscription checkout, payment verification, signed webhooks, idempotency
- Grace period, status transitions, payment history, upgrade/downgrade/cancel

## Phase 6 — UIs
- Marketing site + pricing + auth pages
- Customer dashboard (overview, chatbots, business, knowledge, appearance, installation, conversations, billing)
- Super-admin dashboard (analytics, customers, products, plans, payments, usage, settings)

## Phase 7 — Widget
- Standalone TS bundle, Shadow DOM isolation, async loading, mobile support

## Phase 8 — Tests & deployment docs
- Vitest/Supertest suites incl. tenant isolation, inactive subscription, webhook signature
- README, deployment guide, API reference

## Status
- [x] Phase 0 — in progress
- [ ] Phase 1
- [ ] Phase 2
- [ ] Phase 3
- [ ] Phase 4
- [ ] Phase 5
- [ ] Phase 6
- [ ] Phase 7
- [ ] Phase 8
