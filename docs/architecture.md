# AMPM Platform — Technical Architecture and Integration Plan

**Status:** DRAFT v0.2, 25 October 2026. AMPM's decisions of 25 October applied where they change the architecture (§0a) and stamped on every decision in §0. Not yet signed off.
**Companions:** [requirements-audit.md](requirements-audit.md) (Q numbers), [data-model.md](data-model.md) (A-1 to A-30), [permission-matrix.md](permission-matrix.md) (P-1 to P-11), [field-matrix.md](field-matrix.md).
**Source of truth being extended:** SPEC §10 (technical and non-functional requirements), §13 (technology ownership, integrations), §14 ("technical architecture and integration plan"), BIZ §8 item 6 ("recommend the technology, hosting, security, backups and maintenance approach"), and audit findings GP-33 to GP-44.

This document recommends; AMPM decides. Every recommendation that depends on an open question carries a decision ID (T-n) that names the question, the alternative, and what it would cost to change later.

---

## 0. Technology decisions register

| ID   | Audit ref    | Decision adopted in this draft                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         | If AMPM decides otherwise                                                                                                               |
| ---- | ------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------- |
| T-1  | Q1, A-1      | One responsive web platform in a single TypeScript codebase: a public and guest-facing web app, an authenticated web app for clients and staff, one API, one worker. Installable (PWA) mode with read-only offline caching arrives in Phase 4. No native apps in v1. **AMPM (2026-10-26): Changed. Native apps for the team and the client from one codebase, with a browser build of the client portals and tablet layouts for both apps; web for the public website.**                                                                                                                                                                               | Native apps are added later as React Native clients of the same API. Nothing in the backend changes; front-end effort roughly doubles.  |
| T-2  | Q14, A-14    | AWS, Mumbai region (ap-south-1), with backup copies in Hyderabad (ap-south-2). All personal data stays in India. **AMPM (2026-10-26): Changed. Hostinger KVM 4 in the India (Mumbai) datacentre instead of AWS compute; Mumbai S3 buckets for backups, media and the restricted identity store; sign-in in the API itself since 20 November 2026 (D-142), replacing Cognito in Mumbai.**                                                                                                                                                                                                                                                               | The same topology runs on Google Cloud or Azure India regions. Containers and PostgreSQL keep the platform portable.                    |
| T-3  | Q2, A-2      | Razorpay for online payments (UPI, cards, net banking, payment links), hosted checkout, webhook-driven activation. Offline payments are recorded manually and activate the same way. **AMPM (2026-10-26): Confirmed. Razorpay, card and UPI, hosted checkout, activation once per transaction; no refunds offered.**                                                                                                                                                                                                                                                                                                                                   | PayU, Cashfree or Stripe India fit the same adapter. Offline-only leaves the gateway adapter dormant.                                   |
| T-4  | Q11, A-11    | WhatsApp Business Platform through a business solution provider, Amazon SES for email, an Indian SMS provider with DLT registration for OTP and fallback. All behind one notification adapter. **AMPM (2026-10-25): Partly decided. Email and WhatsApp required, SMS proposed; providers to be confirmed.**                                                                                                                                                                                                                                                                                                                                            | Any provider swap is an adapter change. Dropping WhatsApp removes the longest onboarding lead time (§10).                               |
| T-5  | Q12, A-12    | Built-in content tables (`cms_pages`, `cms_showcase_items`) rendered statically by the public web app. **AMPM (2026-10-25): Dropped. No content editor; the website is static and maintained outside the app.**                                                                                                                                                                                                                                                                                                                                                                                                                                        | A headless CMS replaces the two tables with a fetch at build time.                                                                      |
| T-6  | Q13, A-13    | Authentication inside the API: Argon2id passwords, authenticator-app codes mandatory for staff, phone OTP optional for clients, invitation and reset tokens, server-side sessions in secure cookies, guest access by tokenised link. No self-registration anywhere. **AMPM (2026-10-26): Changed. Authentication back inside the API since 20 November 2026 (D-142, D-147), replacing Amazon Cognito (Mumbai): Argon2id passwords plus authenticator-app codes for staff, a one-time code by SMS for prospects and clients with email and mobile verified at activation; principals, guest tokens, entitlements and no self-registration in the API.** | A managed identity provider (Cognito, Auth0, Keycloak) can front the same session model; guest tokens and entitlements stay in the API. |
| T-7  | Q15, A-15    | Sized for 50 staff, 40 concurrent weddings, 1,500 guests per wedding, 500 hotels, 2 TB of media in year one. A modular monolith (one API, one worker) serves this with room for tenfold growth by adding replicas. **AMPM (2026-10-25): Changed. Sized for about 200 hotels and 20 concurrent weddings; the monolith still fits.**                                                                                                                                                                                                                                                                                                                     | Beyond tenfold growth, media processing and notifications move to their own services; the module boundaries in §5 are the seams.        |
| T-8  | Q16, A-16    | INR, English, Asia/Kolkata by default; GST fields present; the guest portal is built with a translation layer from day one so Hindi or other languages are a content task, not a rebuild. **AMPM (2026-10-25): Confirmed. INR and English.**                                                                                                                                                                                                                                                                                                                                                                                                           | Multi-currency adds exchange-rate snapshots to money fields.                                                                            |
| T-9  | Q17, A-17    | Retention jobs, consent capture at the enquiry form and RSVP portal, erasure handled through support tooling, breach runbook. Designed to the Digital Personal Data Protection Act 2023 (GP-40). **AMPM (2026-10-25): Changed. No automatic deletion; retention actions require AMPM approval.**                                                                                                                                                                                                                                                                                                                                                       | Periods and notice wording are configuration and copy.                                                                                  |
| T-10 | Q10          | Phase 1 is deployed on the full production topology from the start; there is no throwaway hosting. **AMPM (2026-10-26): Changed. One box from phase 1: production and staging as separate Compose projects on the KVM 4; staging moves to a small second VPS if the box runs tight.**                                                                                                                                                                                                                                                                                                                                                                  | A reduced Phase 1 runs single-availability-zone database and one task per service on the same code.                                     |
| T-11 | Q1, GP-34    | Offline behaviour in Phase 4: run-of-show, readiness checklists and arrival lists are cached for reading; incident reports and cue updates queue locally and sync with a conflict log. **AMPM (2026-10-25): Changed. Offline-first in the native apps from launch, with sync, conflict detection and protected local storage. Built in phase 4: D-412, D-413.**                                                                                                                                                                                                                                                                                                                        | Without offline support the service worker is omitted.                                                                                  |
| T-12 | GP-35, GP-36 | Proposed targets: 99.5 percent monthly availability excluding announced maintenance, API p95 under 400 ms, portal pages interactive under 3 seconds on 4G, WCAG 2.1 AA for client and guest portals, last two versions of Chrome, Safari, Edge and Firefox plus Android WebView. **AMPM (2026-10-25): Still open. Targets not addressed; proposal stands.**                                                                                                                                                                                                                                                                                            | AMPM may raise or lower; costs scale with availability.                                                                                 |
| T-13 | Q14          | Backups: database point-in-time recovery for 35 days plus daily snapshots copied to the second region; object storage versioning and cross-region replication; quarterly restore drill. Recovery point 15 minutes, recovery time 4 hours. **AMPM (2026-10-26): Changed. pgBackRest archives to an encrypted Mumbai bucket forced every minute, full weekly and differential daily, retention two full sets and fourteen days; Hostinger weekly backups and snapshots as the second layer; monthly restore rehearsal into staging, quarterly full rebuild; targets fifteen minutes and four hours measured, not assumed.**                              | Tighter targets need a warm standby in the second region at roughly double the database cost.                                           |
| T-14 | Q6, RK       | Support model includes on-call cover on wedding days and a deployment freeze while any project is in `live` status. **AMPM (2026-10-25): Not addressed, stands. Not addressed; stands.**                                                                                                                                                                                                                                                                                                                                                                                                                                                               | Office-hours-only support shifts incident handling to AMPM staff on the day.                                                            |

---

## 0a. Changes from AMPM's decisions (25 October 2026)

| Decision                                                                                                                            | Change in the architecture                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| ----------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Q1 native iOS and Android apps; offline use on the wedding day with synchronisation, conflict detection and protected local storage | T-1 and T-11 change: the team app and the client app are native builds from one React Native (Expo) codebase in TypeScript, sharing the API and the policy module. The public website stays a Next.js site. Each app keeps a local store (SQLite) for the user's role-scoped data, a change queue that replays on reconnect with the original timestamps, server-wins rules for status transitions and a conflict log for everything else, encryption at rest on the device and wipe on sign-out. Push notifications are added to the channels. Whether the client portal also needs a web build is open; React Native Web would provide it from the same code. |
| Q12 no website editing in the app                                                                                                   | T-5 is dropped: the public site is a static Next.js site maintained by the developer; the `cms_*` tables are not built.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| Q13 mobile number and OTP for prospects and clients                                                                                 | T-6 changes: OTP by SMS with WhatsApp fallback replaces passwords for prospects and clients; sessions remain server-side. Staff authentication is still to be finalised; the authenticator-app recommendation stands. SMS DLT registration becomes a launch dependency because OTP depends on it.                                                                                                                                                                                                                                                                                                                                                               |
| Q2 card and UPI online; gateway chosen by AMPM                                                                                      | T-3 becomes an adapter with the provider open; any of Razorpay, PayU or Cashfree meets the card, UPI and webhook needs. Idempotent activation (§7.1) is now an explicit AMPM requirement.                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| Q20 live chat on the home page                                                                                                      | A real-time channel is added: WebSocket connections on the API (Socket.IO) with Redis as the message bus, backed by the `conversations` and `messages` tables; push notifications wake the apps; a staff chat console lives in the team app.                                                                                                                                                                                                                                                                                                                                                                                                                    |
| Q9 street view, menu grids, indicative price ranges; about 200 hotels                                                               | Links out to Google Maps and Street View, with no provider or key (D-248); search stays on PostgreSQL.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| Q15 about 20 concurrent weddings, 200 hotels                                                                                        | T-7 sizing shrinks; the modular monolith and the single database are more than enough; the load profiles in test-cases scale down.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| Q8 and Q17 no automatic deletion; AMPM approves retention actions                                                                   | T-9 changes: retention jobs produce deletion proposals that a Super Admin approves in the team app; nothing is deleted unattended.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| Q16 no GST invoices from the platform                                                                                               | Invoice generation is reduced to internal records; the GST fields stay optional.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| Q4 milestone payments not online in the first release                                                                               | The gateway serves subscription payments only until AMPM approves milestone collection.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| Q10 one first release covering discovery, wedding management, vendors, RSVP, chat and offline operations                            | The phase plan in §13 stays as the build order, but exit from Phase 4 becomes the launch gate unless AMPM agrees to launch hotel discovery first (open point).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| Q14 hosting and recovery to be confirmed                                                                                            | T-2 and T-13 stand as the recommendation to be agreed.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |

Containers after the decisions:

```mermaid
flowchart TB
    subgraph apps ["Native apps (React Native, Expo)"]
        team["Team app: iOS and Android, offline-first, department-scoped"]
        client["Client app: iOS and Android (web build open)"]
    end
    subgraph web ["Web"]
        site["Public website: static Next.js, enquiry and demo request, login entry points"]
        guest["Guest RSVP pages: web, link-based"]
    end
    api["API: NestJS modular monolith, REST and WebSocket"]
    worker["Worker: jobs, webhooks, sync conflict handling, retention proposals"]
    db[("PostgreSQL")]
    redis[("Redis: queues, sessions, chat bus")]
    store[("Object storage: media, documents, restricted")]
    team --> api
    client --> api
    site --> api
    guest --> api
    api --> db
    api --> redis
    api --> store
    worker --> db
    worker --> redis
    worker --> store
```

## 1. Architecture principles

Derived from the specification rather than invented. Each principle names its source.

1. **One backend, several experiences.** One API and one database serve the public website, client portal, team workspace and guest portal (SPEC §10 "shared backend with separate user experiences and permission boundaries"). Nothing is copied between experiences.
2. **Authorisation lives in the API and the storage layer, never only in the interface** (SPEC §6.1, §4 security note). Every request passes the policy pipeline in §6; files are reachable only through short-lived signed links; exports run through the same filters.
3. **A modular monolith, not microservices.** At T-7 scale one deployable API and one worker are simpler to run, cheaper, and easier for a small team to reason about. Module boundaries (§5) follow the data model so that a split later is a deployment change, not a rewrite.
4. **Commercial rules are configuration** (SPEC §10 "avoid hard-coded commercial rules"). Plans, packages, categories, thresholds, templates and labels are database rows editable by the Super Admin.
5. **Everything important is versioned, audited and recoverable.** Soft deletes, immutable shared versions, append-only audit events, point-in-time database recovery (SPEC §10 audit trail and backups).
6. **Privacy by design** (BIZ rule 7, SPEC §2.5). Field visibility classes, a separate restricted store for identity documents, minimal guest data, retention jobs, consent captured where data enters.
7. **Managed, boring infrastructure.** Managed PostgreSQL, object storage, queues and containers; infrastructure defined as code; nothing hand-built on a server.
8. **Integrations behind adapters** (SPEC §10 "documented integration boundaries"). Payment, messaging, email, video and maps are each one interface with one provider implementation, so a provider change never touches business logic.

---

## 2. System context

```mermaid
flowchart LR
    visitor["Public visitor"]
    prospect["Demo prospect"]
    client["Client user (owner, approver, viewer)"]
    staff["AMPM staff (nine roles)"]
    guest["Invited guest (token link)"]

    subgraph ampm ["AMPM platform (AWS Mumbai)"]
        web_public["Public and guest web app"]
        web_app["Client portal and team workspace web app"]
        api["API (modular monolith)"]
        worker["Worker (jobs and webhooks)"]
        db[("PostgreSQL")]
        store[("Object storage: media, documents, restricted")]
    end

    pay["Payment gateway"]
    wa["WhatsApp provider"]
    mail["Email service"]
    sms["SMS provider (DLT)"]
    video["Video delivery service"]
    maps["Maps service"]
    mon["Monitoring and error tracking"]

    visitor --> web_public
    guest --> web_public
    prospect --> web_app
    client --> web_app
    staff --> web_app
    web_public --> api
    web_app --> api
    api --> db
    api --> store
    worker --> db
    worker --> store
    api -- "orders, links" --> pay
    pay -- "webhooks" --> worker
    worker --> wa
    worker --> mail
    worker --> sms
    wa -- "delivery status" --> worker
    api --> video
    web_public --> maps
    api --> mon
    worker --> mon
```

Who talks to what, in words:

- **Public visitors and guests** use only the public and guest web app. Public pages are static and cacheable; the RSVP pages are token-gated and call the API with that token.
- **Prospects, clients and staff** use the authenticated web app, which calls the API with its access token (D-473).
- **The API** is the only process that reads or writes the database and object storage on behalf of users. **The worker** runs jobs and receives provider webhooks; it shares the API's code and policy modules.
- **Providers** never receive more than the data the integration needs (§10).

---

## 3. Containers

```mermaid
flowchart TB
    subgraph edge ["Edge"]
        cdn["CDN with signed URLs (CloudFront)"]
        waf["Web application firewall"]
        alb["Load balancer (TLS termination)"]
    end
    subgraph compute ["Containers (ECS Fargate)"]
        wp["web-public: Next.js, static marketing pages and RSVP portal"]
        wa["web-app: Next.js, client portal and team workspace"]
        api["api: NestJS modular monolith, REST and OpenAPI"]
        wk["worker: same codebase, BullMQ consumers and schedulers"]
    end
    subgraph data ["Data (managed)"]
        pg[("PostgreSQL 16, Multi-AZ, PITR")]
        rd[("Redis: queues, sessions, rate limits, cache")]
        s3m[("S3 media bucket")]
        s3d[("S3 documents bucket")]
        s3r[("S3 restricted identity bucket, separate KMS key, no CDN")]
    end
    subgraph ops ["Operations"]
        sec["Secrets Manager and KMS"]
        logs["CloudWatch logs, metrics, alarms"]
        err["Sentry errors and traces"]
        ci["GitHub Actions CI and CD, Terraform"]
    end

    cdn --> waf --> alb
    alb --> wp
    alb --> wa
    alb --> api
    wp --> api
    wa --> api
    api --> pg
    api --> rd
    api --> s3m
    api --> s3d
    api --> s3r
    wk --> pg
    wk --> rd
    wk --> s3m
    wk --> s3d
    wk --> s3r
    cdn -. "signed media" .-> s3m
    api --> sec
    wk --> sec
    api --> logs
    wk --> logs
    api --> err
    wa --> err
    ci --> compute
```

| Container      | Responsibility                                                                                                                                                                                 | Scaling unit                                   | Notes                                                                                                                 |
| -------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------- | --------------------------------------------------------------------------------------------------------------------- |
| web-public     | Marketing pages rendered statically from the content tables (T-5); guest RSVP portal; enquiry and demo request forms                                                                           | Horizontal, stateless                          | Separate from the authenticated app so guests and visitors never reach staff or client code paths. Cached at the CDN. |
| web-app        | Client portal, demo mode and team workspace as one Next.js app with route groups per experience                                                                                                | Horizontal, stateless                          | Server components fetch through the API with the session cookie; no direct database access from the web tier.         |
| api            | All business logic, the policy pipeline (§6), serialisers per visibility class, OpenAPI contract, webhook signature verification                                                               | Horizontal, stateless                          | NestJS modules map to data-model modules (§5).                                                                        |
| worker         | Scheduled jobs, queued jobs, provider webhooks, media processing, exports, imports, retention                                                                                                  | Horizontal by queue                            | Same repository as the API; deployed as a separate service so job load never slows requests.                          |
| PostgreSQL     | System of record, full-text search for hotels, partitioned audit and notification tables                                                                                                       | Vertical, read replica for reports when needed | RDS Multi-AZ; encrypted with a customer-managed key.                                                                  |
| Redis          | Job queues, server-side sessions, rate-limit counters, short-lived caches (entitlements, configuration)                                                                                        | Vertical                                       | ElastiCache; nothing in Redis is the only copy of anything.                                                           |
| Object storage | Three buckets by sensitivity: media (served through the CDN with signed URLs), documents (signed URLs from the API only), restricted identity documents (separate key, no CDN, access audited; since D-392 an encrypted folder on AMPM's server, apart from the ordinary files) | Unlimited                                      | Versioning on; cross-region replication to Hyderabad (T-13).                                                          |
| Video delivery | Hotel clips up to 25 MB, played from AMPM's own media store through signed, expiring links (D-248)                                                                                             | With the API                                   | "Controlled video delivery" (SPEC §10) with no provider or transcoding; revisit for wedding films.                    |

---

## 4. Technology choices

Each row is a short architecture decision record. "Reversibility" says how hard the choice is to change after Phase 1.

| #   | Area                                | Chosen                                                                                                                           | Alternatives considered                             | Why this one                                                                                                                                                                                                               | Reversibility | Tied to   |
| --- | ----------------------------------- | -------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------- | --------- |
| 1   | Language and runtime                | TypeScript on Node 20 LTS end to end                                                                                             | Python with Django, Ruby on Rails, Java with Spring | One language across web and API; static types make the per-class serialisers (§6) checkable at compile time; large talent pool in India; Next.js synergy.                                                                  | Medium        | T-7       |
| 2   | Web framework                       | Next.js 14 (App Router)                                                                                                          | Remix, SvelteKit, Nuxt                              | Static generation for the marketing site, server rendering for portals, image optimisation, mature ecosystem.                                                                                                              | Medium        | T-1, T-5  |
| 3   | API framework                       | NestJS                                                                                                                           | Fastify alone, Express, tRPC inside Next.js         | Enforced module boundaries, dependency injection, guards and interceptors that map directly onto the policy pipeline, OpenAPI generation, separate deployable from the web tier.                                           | Medium        | §5, §6    |
| 4   | ORM and migrations                  | Prisma                                                                                                                           | Drizzle, TypeORM, Knex                              | Schema as code that mirrors data-model.md, versioned migrations, type-safe queries. Row scoping is done in a repository layer; PostgreSQL row-level security is kept as optional hardening (§6).                           | Medium        | §8        |
| 5   | Database                            | PostgreSQL 16 on RDS Multi-AZ                                                                                                    | MySQL, Aurora PostgreSQL                            | JSONB, declarative partitioning, full-text search with trigram indexes, mature tooling. Aurora is the upgrade path if throughput demands it.                                                                               | Low           | T-2, T-13 |
| 6   | Jobs and queues                     | BullMQ on Redis                                                                                                                  | Amazon SQS with Lambda, pg-boss on PostgreSQL       | Delayed and repeatable jobs, retries with backoff, per-queue concurrency, a dashboard. pg-boss is the simpler alternative if AMPM wants to avoid Redis; Redis also serves sessions and rate limits, so it earns its place. | Medium        | §9        |
| 7   | Object storage and CDN              | S3 with CloudFront signed URLs; three buckets by sensitivity                                                                     | Cloudflare R2                                       | Versioning, replication, per-bucket keys, lifecycle rules for retention, signed access for everything non-public.                                                                                                          | Low           | T-2, T-9  |
| 8   | Video                               | AMPM's own server, 25 MB a clip, signed expiring links (D-248)                                                                                  | Cloudflare Stream or Mux; S3 plus MediaConvert plus HLS | No cost and no third party; clips are short. A provider adds long films and quality that adapts to the connection.                                                                                                         | Low           | SPEC §10  |
| 9   | Image processing                    | sharp in the worker: thumbnails, WebP, size limits, metadata stripping                                                           | Provider image API                                  | Removes location metadata from guest-uploaded images; generates sizes once at upload.                                                                                                                                      | Low           | GP-37     |
| 10  | Authentication                      | Self-managed in the API (T-6)                                                                                                    | Cognito, Auth0, Keycloak                            | No self-registration, three principal types and guest tokens are custom whatever the provider; keeps ownership with AMPM (SPEC §13).                                                                                       | Medium        | Q13       |
| 11  | Authorisation                       | Policy module evaluated in guards, repository scoping, DTO serialisers per class; tests generated from the permission matrix     | Hand-written checks per endpoint                    | Makes permission-matrix.md executable and testable (§6).                                                                                                                                                                   | Low           | SPEC §12  |
| 12  | Payments                            | Razorpay hosted checkout, orders, payment links, webhooks                                                                        | PayU, Cashfree, Stripe India                        | India-first methods, reliable webhooks, card data never touches AMPM so PCI scope stays at the smallest self-assessment level.                                                                                             | Low (adapter) | T-3       |
| 13  | Messaging                           | WhatsApp through a provider, SES email, DLT-registered SMS                                                                       | Twilio for all three                                | Channels Indian guests use; template approval and DLT handled by specialists.                                                                                                                                              | Low (adapter) | T-4       |
| 14  | Search                              | PostgreSQL full-text and trigram search over a maintained hotel search view                                                      | Meilisearch, Typesense, OpenSearch                  | Five hundred hotels do not justify a search cluster; the view is rebuilt by the worker when hotel data changes.                                                                                                            | Low           | T-7       |
| 15  | Maps                                | Links to Google Maps and Street View, no provider (D-248)                                                                        | Static map images from a provider                   | No account, card or key, and Google learns nothing until the client taps; the hotels hold no coordinates yet.                                                                                                              | Low           | —         |
| 16  | Compute                             | ECS Fargate services behind an application load balancer and WAF                                                                 | Kubernetes, EC2 with Docker Compose, App Runner     | Managed containers without cluster operations; scales per service; fits a small team.                                                                                                                                      | Medium        | T-2, T-10 |
| 17  | Infrastructure as code and delivery | Terraform; GitHub Actions; trunk-based development; expand-and-contract migrations                                               | AWS CDK, GitLab CI                                  | Reproducible environments, reviewable infrastructure changes, no manual console work.                                                                                                                                      | Low           | §12       |
| 18  | Observability                       | CloudWatch logs, metrics and alarms; Sentry for errors and traces; synthetic uptime checks                                       | Datadog, Grafana Cloud                              | Enough signal for the scale; one place for alarms; errors with context. Business audit stays in `audit_events`, not in logs.                                                                                               | Low           | GP-38     |
| 19  | Secrets and keys                    | AWS Secrets Manager; three customer-managed KMS keys (database, general storage, restricted bucket)                              | Vault                                               | Rotation, access logging, separate blast radius for identity documents.                                                                                                                                                    | Low           | GP-37     |
| 20  | Testing                             | Vitest unit tests, Playwright end-to-end, contract tests per adapter, an authorisation suite generated from permission-matrix.md | —                                                   | The acceptance scenarios in SPEC §12 (tampering with URLs, API requests and file links) become automated tests.                                                                                                            | —             | SPEC §12  |
| 21  | Offline (Phase 4)                   | Workbox service worker, read caches, a mutation queue with server timestamps                                                     | Native app                                          | Event-day resilience without an app store (T-11).                                                                                                                                                                          | Low           | GP-34     |

---

## 5. Module boundaries inside the API

Modules mirror data-model.md. Dependencies point downward only; a module may call the modules below it and never the ones above. This is what keeps the monolith modular and makes a later split possible.

```mermaid
flowchart TB
    subgraph kernel ["Shared kernel"]
        auth["Identity and sessions (A)"]
        policy["Policy and entitlements"]
        audit["Audit events (A)"]
        notify["Notifications (A)"]
        docs["Documents and media (N)"]
        config["Configuration and reference data"]
    end
    crm["CRM, subscriptions, agreements, payments (B)"]
    hotels["Hotel intelligence (C)"]
    consult["Hotel consultancy (D)"]
    approvals["Approvals (I)"]
    projects["Wedding projects and membership (E)"]
    functions["Functions and run-of-show (F)"]
    budget["Budget and finance (G)"]
    vendors["Vendors, artists, production (H)"]
    creative["Creative, client requests (I)"]
    guests["Invitations, guests, RSVP (J)"]
    logistics["Rooms, travel, transport (K)"]
    menus["Menus (L)"]
    tasks["Tasks (M)"]
    ops["Staffing, incidents (M)"]
    closure["Checklists, closure, feedback (O)"]
    cms["Public content (P)"]

    crm --> kernel
    hotels --> kernel
    consult --> hotels
    consult --> crm
    approvals --> kernel
    consult --> approvals
    projects --> crm
    projects --> consult
    functions --> projects
    tasks --> projects
    budget --> projects
    budget --> approvals
    budget --> consult
    budget --> tasks
    vendors --> budget
    vendors --> functions
    creative --> vendors
    creative --> functions
    guests --> creative
    guests --> functions
    logistics --> guests
    logistics --> hotels
    menus --> guests
    menus --> vendors
    ops --> logistics
    ops --> menus
    closure --> ops
    closure --> budget
    cms --> hotels
```

Rules the code review enforces:

- A module exposes a service interface and domain events; other modules never query its tables directly.
- Cross-module reactions (for example attendance changes recalculating menu headcounts) go through domain events handled by the worker, not through direct calls upward.
- Approvals and tasks stand below everything that has something to approve or to do (D-260, D-317), and import none of it. A module above registers its kind of record with the approvals module, asks inside its own transaction, and is told of the answer in the transaction that settles it. The tasks module reads a wedding through the projects module; a task's function is tied to its wedding by a foreign key, so it needs nothing from the functions module (D-319). Client requests are their own small module for the same reason, on projects and the shared comments alone (D-320): they wait for neither vendors nor designs. The chat makes a request of a message through that module's service (D-321), so the chat stands above it, and has no way to the approvals module. The budget is the first of phase 2 to stand on both projects and approvals (D-322): it registers its lines as something a family says yes to, and neither module knows of it. Contracts and what was spent live in the budget module, since signing a contract commits its lines in one transaction (D-324). A contract with a hotel completes a step of that hotel's enquiry through a service of the consultancy module, inside the same transaction and never through its tables. Milestones and invoices are the second half of module G in a module of their own above the budget (D-325). Every payment stays in the CRM's one ledger, reached through a small service of the CRM made for weddings; an invoice from a hotel or a vendor writes its cost through the budget module. The family's statement is made there too, since it reads both the budget and the payments (D-326). The PDFs the API makes are drawn by one small set of helpers (`apps/api/src/pdf/`, PDFKit) with the print colours of `packages/tokens` and AMPM's own fonts, and are kept and served like every other document. A wedding's large changes are two modules, for the same reason (D-327). `changes` stands under the projects, functions, budget and client-requests modules: each notes there, inside its own transaction, that something moved, and knows nothing of who hears of it. `change-reviews` stands above every module that has something a change can touch, asks each what is open of its own, and gives out the tasks; nothing imports it. The vendor master (`vendors`, D-328) stands on the settings, the documents and the audit alone and knows of no wedding: what puts a vendor on one stands above it. A module built later, vendors or the run of show, adds its own records there and nowhere else.
- The hotels, consultancy and agreements modules stand below projects, and learn which wedding a client's record joins from one leaf of it, `WeddingAboutModule`, which imports none of them (D-347). They import nothing else of the projects module.
- The shared kernel has no knowledge of weddings; it provides identity, policy, audit, notifications, files and configuration to everyone.
- Each module owns its Prisma models and migrations, under one schema.

---

## 6. How the permission matrix is enforced

Every request, file download and export runs the same pipeline. This is the implementation of permission-matrix.md §1.

```mermaid
flowchart LR
    req["Request"] --> authn["1. Authenticate: access token, guest token or webhook signature"]
    authn --> principal["2. Principal: staff, client, demo, guest, system"]
    principal --> ent["3. Entitlements (clients): subscription + agreements + memberships, cached 5 minutes"]
    ent --> guard["4. Guard: permission key and scope (all, assigned, own)"]
    guard --> scope["5. Repository scoping: project membership, is_demo, visibility, soft delete"]
    scope --> svc["6. Service: business rule and status transition check"]
    svc --> ser["7. Serialiser chosen by principal and class set"]
    ser --> audit["8. Audit when the action or field class requires it"]
    audit --> resp["Response, signed URL or export file"]
```

Design details that matter:

- **Sessions.** Staff and client sessions are server-side records (`sessions`) behind an access token the app sends as a Bearer. In a browser the token is good only together with that browser's own key, a `__Host-` cookie (HttpOnly, Secure, SameSite=Strict) no page can read (D-473); the phone app keeps its token in the phone's safe. They expire after 12 hours of inactivity for staff and 30 days for clients, and are revoked on role or membership change. What the phone app asks by itself while nobody has touched it for a quarter of an hour carries `x-ampm-unattended` and counts as no activity (D-415). Guest tokens from `rsvp_tokens` are exchanged once for a short session bound to the family group. Webhooks authenticate by provider signature and are processed by the worker.
- **Permission keys** are seeded from permission-matrix.md §10 and attached to roles; the guard checks the key and the scope qualifier before any data is read.
- **Every route says who may call it** (D-456): `@Public()`, `@RequirePermission(key)`, or `@CallerChecked(how, who)` for a family's own pages and for what everybody may do about themselves. The guard refuses a route that says nothing, and a caller of another kind than `who`, both with a 404; `route-marks.spec.ts` fails CI for the first.
- **Scoping is in the repository layer**, not in each service: every query on a project-owned table is filtered by the principal's project memberships; demo principals are filtered by `is_demo`; soft-deleted rows are excluded by default. PostgreSQL row-level security can be enabled on the same tables in Phase 5 as a second line of defence.
- **Serialisers per class.** Each resource has one response model per visibility set (for example `BudgetLineClientView`, `BudgetLineInternalView`, `BudgetLineFinanceView`). The pipeline picks the model; fields outside it do not exist in the response, so "hiding in the interface" (SPEC §6.1) cannot happen by accident.
- **Denial equals absence.** A record the principal cannot see returns the same 404 as a record that does not exist.
- **Files** are never public paths. The API checks the owning record, mints a `document_access_links` row, and returns a signed storage URL valid for 15 minutes. Identity-document reads additionally write an audit event and alert.
- **Upload bodies are read after the guards** (D-176, D-187). Every route that takes a file reads the body itself, through the shared bounded reader in `apps/api/src/common/bounded-body.ts`, as the first step of its handler. By then authentication, the rate limit, the permission guard and an upload slot have all been checked, so an anonymous or unauthorised caller costs the API no buffering. The reader accepts only the route's media type (415 otherwise; `application/octet-stream`, or also `text/csv` for the imports), requires a Content-Length (a chunked body is refused), answers 413 to a declared length over the route's cap before reading a byte, stops with 413 as soon as the bytes it counts pass the cap, and gives up after 60 seconds. The caps: the media upload 25 MiB; the milestone contract, the agreement's signed copy and the reference's consent 20 MiB; a hotel's documents the largest cap of their type (25 MiB for a fact sheet, 20 MiB otherwise); the four import previews (`POST /hotels-admin/imports/hotels`, `/rooms`, `/venues` and `/rates`) 5 MiB. No other parser reads a body before the guards: the JSON parser is the only one (100 KB), so a body of another type on a JSON route is never read, and the global raw parser and its path lists are gone since Slice 6 of the [hotel information form plan](planning/hotel-information-form-plan.md). Each upload route carries `@UploadRoute()` (`apps/api/src/common/upload-slot/`): the upload rate limit, which fails closed, and an upload slot taken after the guards, at most 2 per principal and 4 per API process, held in memory; with none free the route answers 503 `unavailable` with `Retry-After: 5`. The slot is held until the handler's work ends, even if the caller hangs up first, and given back once; a handler that never settles loses its slot after 5 minutes, logged as `upload_slot.force_released`. An architecture test (`upload-coverage.spec.ts`) fails for a route that reads a body without it. Importing a preview (`POST /hotels-admin/imports/<kind>/:jobId/apply`) takes no file: it is an ordinary JSON route with an empty body, and its rows come from the preview's stored job, never from the request (D-181).
- **Every file is checked by its content** (D-187 §2 and §3). Hand-written readers in `apps/api/src/modules/documents/content/` (no new dependency; the entry point is `inspectContent`) decide what a file is from its bytes, never its name or declared type, and refuse what they cannot vouch for: a polyglot (a file that is also a ZIP or carries a PDF header); in Office packages, Word, macros, ActiveX and OLE objects, add-ins, external links and DDE formulas, after a bounded ZIP reader that refuses ZIP64, traversal, duplicate names and zip bombs; in the older .ppt and .xls, Word, encryption and macro storages; in PDFs, JavaScript, launch actions, embedded files, rich media and XFA forms, in every object and object stream, and a PDF that needs a password to open (one locked only against changes passes, D-185); and HEIF and AVIF photos. A document's type decides the kinds it takes and a cap per kind (`DOCUMENT_TYPE_RULES` in `packages/core`): a fact sheet a PDF or a PowerPoint file, a food or beverage menu a PDF, an image or an Excel workbook, every other type a PDF, JPEG or PNG. A media asset takes JPEG, PNG, WebP and GIF as an image and MP4 (a QuickTime MOV included) as a video. A document is checked, then held to its kind's cap (413), then scanned, then its image re-encoded, and only then stored, under the detected kind's type. A refusal answers 415 for a type the upload does not take and 400 for anything refused inside one, with a message from `UPLOAD_REFUSAL_MESSAGES` on the `file` field; the rule it broke is logged as `upload.refused`, with every value read from the file (a part name, a link's target, a filter's name) masked.
- **Images are processed one at a time** (D-187). sharp runs with its operation cache off, one thread per image, a 25-megapixel input limit and `failOn: "error"`, behind one queue for the whole process that media derivatives and document images share. A job has 60 seconds once it starts: past them its caller gets a 503 `unavailable`, `image_queue.timeout` is logged without personal data, the next job starts, and libvips' own 60-second limit stops the work left behind. An image over 25 megapixels is refused from its header. A JPEG or PNG kept as a document is re-encoded upright, without its metadata and never downscaled; a media original keeps its bytes.
- **No answer is kept by a phone's or a browser's own cache** (D-418, D-433). The API says `Cache-Control: no-store` with every answer whose route does not say otherwise, and the app turns the system's own web cache off and empties it as it starts, on an iPhone and on an Android phone: what a phone keeps is in the encrypted file of the wedding day alone (D-412).
- **Stored files are served restrictively** (D-187). The two byte routes (`GET /documents/links/:linkId/:token` and `GET /media/blob`) send the detected type with `nosniff`, `Content-Security-Policy: default-src 'none'` (plus `sandbox` on raster images), `Cross-Origin-Resource-Policy: same-site`, and `Content-Disposition: inline` only for PDFs and raster images, `attachment` for everything else.
- **A hotel's documents library** (D-187 §6). A hotel's fact sheets, menus, floor plans and other files are Module N documents owned by the hotel, always internal, under permission-matrix §5.3 "Hotel documents" (SA and HT CRUD, SM and PM read). `GET /hotels-admin/hotels/:hotelId/documents` lists the live documents with their earlier versions; `POST …/documents?type=&title=&replaces=` files one (the raw octet-stream body, read after the guards, in an upload slot, and only once the checks that need no file have passed: the hotel, the cap, the update key and the document replaced), as the next version when `replaces` names the latest version of a live document of the same type; `DELETE …/documents/:documentId` removes a document with every version; `POST …/documents/:documentId/link` mints the 15-minute link. A hotel holds at most 100 live documents, and a document at most 50 versions; the upload locks the hotel's row in its transaction to hold the cap and to keep two replacements from following one version. The hotels module reaches the documents only through `DocumentsService` and `DocumentVersionsService` (a downward C→N dependency).
- **Hotel information requests** (D-188 §3 to §5). The staff side of the hotel information form, under permission-matrix §5.3 "Hotel information requests" (SA and HT create, read and update; SM and PM read; anyone else is answered 404). `GET /hotels-admin/hotel-duplicate-hints?name=&webAddress=` (create) names up to 20 catalogue hotels a proposed new hotel may already be: by name or name variant (case and accents ignored), by web address (core `normaliseWebAddress`: no scheme, `www.`, query, trailing slash or trailing dots; an address that names a user is refused) and by host, deleted hotels included. It answers none, without reading the catalogue, until the name has three telling characters or the address a host with a dot, and a member of staff may ask it 60 times a minute (`hotel_form.hints`, failing open). `POST /hotels-admin/info-requests` (create) makes a request for an existing hotel or a proposed new one; `POST …/info-requests/:id/reissue` (update) replaces its link. Only these two answer the link, `<PUBLIC_SITE_URL>/hotel-form#k=hfl_…`, once and with `Cache-Control: no-store`: the database holds only its SHA-256, and no audit image, event or log line ever holds it. Once the request is committed the link is always answered: each reads the request back in its own transaction, and answers that copy when the request cannot be read again after the email, whose own failures answer `failed`. They share the fail-closed rate limit `hotel_form.links` (30 links per member of staff in ten minutes), and each is audited with the action `share`. One live request per hotel and per proposed web address answers 409. A test request is the Super Admin's, for a draft or new hotel only. `POST …/:id/share-record` records a WhatsApp, copy or other share (audited `share`); `PATCH …/:id` changes the label, note and recipient and extends the link up to `maxExtensionDays` past its first expiry; `POST …/:id/revoke` is the §7 move with a reason. A label or note, or a share's note, that holds a pasted link (`hfl_` and 20 or more base64url characters, or `#k=`) is refused on its field (400). Every change (PATCH, share-record, revoke, reissue) reads the request under its row's lock (`SELECT … FOR UPDATE`) in the transaction that writes it, its event and its audit, so a change that meets a revoke still writing waits for it, then answers 409. `GET /hotels-admin/info-requests` (the inbox: cursor, status, kind, `includeTests`) and `GET /hotels-admin/hotels/:hotelId/info-requests` (a hotel's history) always answer summaries, whoever reads them; `GET /hotels-admin/info-requests/:id` (read) answers a holder of `hotels.info_requests.update` the full view, with the recipient and the latest events, and every other reader the summary. `GET /hotels-admin/hotel-form-mode` (read) answers the form's mode alone, `{ mode }`, read past the configuration cache, so the staff sheets say what "Email it" will do. Every change writes its request event in its transaction. The link is emailed (template `hotel_form.link`, an external recipient, the policy's reply-to when set) only when staff ask and the form's mode, read past the configuration cache, admits the request: `on`, or `test_only` for a test request; otherwise the answer says why. The send job asks the same of every queued `hotel_form.*` email, through a gate the hotels module registers on the notification service, and drops one the mode no longer admits or whose request is gone or deleted, and a link email whose request is no longer live or whose link was reissued after it was queued (the email carries its link's generation as a gate reference, held beside the render variables and never rendered), its address and data cleared. A queued email whose send job the queue refuses is failed and cleared at once. A hotel's `DELETE` revokes its live request in its own transaction, as the System, locking the hotel's row and then the request's; a request staff revoked meanwhile is left as it is, and the deletion goes on.
- **Refresh and reminders** (Slice 14, D-201). `POST /hotels-admin/info-requests/bulk` (`hotels.info_requests.create`, at most 25 distinct hotels) creates a refresh request per hotel through the single create path, so each is checked under lock, audited `share` and answers its link once (`Cache-Control: no-store`); the recipient is carried over from the hotel's latest request that had one, and "Email it" goes only to a hotel with one. A hotel holding a live request is skipped with its reference, an unknown or deleted one as `unknown_hotel`, and one that fails as `failed`, the rest going on; the route has its own fail-closed limit (`hotel_form.bulk`, 3 calls per member of staff in ten minutes). `POST …/info-requests/:id/remind` (`.update`, `hotel_form.reminders`, 30 in ten minutes) emails the recipient the template `hotel_form.reminder`: the reference, the hotel's name, the date the link was sent and its expiry, never the link, which the hotel may have forwarded. It answers 409 unless the request is open or sent back for changes, its link stands, and no reminder went in the last 24 hours, and 400 without a recipient. The daily job `hotel_form.reminders` (04:30 UTC, recorded on `job_runs`) reminds once per link an open request whose link was issued a week ago with no code asked, and once per expiry date a request three days from expiry. Every reminder reads its request under its row's lock and writes the event `reminder_sent` (reason, generation, expiry) only once its email is queued, staff's with a `share` audit; the send gate drops a queued reminder once the hotel submits or the link is reissued.
- **Daily digest and counters** (Slice 14, D-201; plan §4.10). The daily job `hotel_form.digest` (03:00 UTC, recorded on `job_runs` and sent at most once a day) counts the last day's request events (requests created, codes asked for, submits, changes asked, merges, reminders, corrections, withdrawals and removal requests) and the requests waiting for review, in review and three days from expiry, leaving test requests out, and sends them as `system.hotel_form_digest` to the active Super Admin and Hotel team in-app and by email: figures and a link to the inbox only, never a hotel's name or text a hotel typed; a quiet day sends nothing. The db-metrics collector writes the form's counters into node-exporter's textfile (requests by status, the oldest waiting for review, events by type, each `hotel_form.*` job's newest success), and the `hotel-form` alert rules (`infra/monitoring/rules/alerts.yml`, steps in `infra/runbooks/monitoring.md`) page on a review waiting five days, a stalled daily job or hourly sweep, and a spike in codes asked for; they act once the monitoring profile is on.
- **The contributor tool** (Slice 14c, D-201; plan decision 20). The Super Admin alone (permission-matrix §5.1 "Hotel form contributors", `admin.hotel_form_contributors.read|update|export`; the Hotel team gets the 404 of a route it may not read) finds the people who filled in hotel information forms by any part of a name or of a mobile's digits (`GET /admin/hotel-intake/contributors?q=`, cursor-paged, newest first), exports what AMPM holds about one (`GET …/:id/export`: their row, consents, codes and sessions with address and browser, corrections and events, never a hash; audited `export`), corrects a name, designation or mobile, read as the form reads them (`PATCH …/:id`, audited `update` with the field names), and masks one with a reason (`POST …/:id/mask`, audited `update`), which cannot be undone and is refused (409) once done: in one transaction under the person's row lock their row is emptied and removed, their codes and any other code asked for the same mobile on the request lose the claim, address and browser (an open one is retired), their sessions end, their consents lose the address, their correction messages become `[masked]`, and the request's change log loses their name and mobile wherever an image held them. Every answer is `no-store`, and the routes share a fail-closed limit (`hotel_intake.contributors`, 60 calls in ten minutes). `audit_events.ip_address` of the contributor's own `guest_token` events stays, append-only and out of reach.
- **What was kept long enough** (phase 3 slice 7d, D-395). `modules/retention` asks one *keeper* of every module that holds something for a time (`KeptForATime`, `apps/api/src/common/kept-for-a-time.ts`): what of it is due, and to erase it once somebody agreed. There are three, for identity documents, a wedding's guests and closed leads; none of them knows of proposals, and the module knows none of their tables. `GET /admin/retention` lists what waits, `POST …/approve` and `POST …/keep` answer up to 100 of them, each on its own, so that one that fails leaves the rest as they are; the yes is stored before anything goes, and whatever is due is worked out again at that moment. The guests' keeper asks every record of `guest-records.ts` for what it holds beside the guest list and may name one (`leftIn`, `eraseLeft` of `GuestRecord`, D-448). Data model §3; permission-matrix note 38.
- **Retention clean-ups** (Slice 14c, D-201; plan decision 20). Nothing is deleted automatically. `GET /admin/hotel-intake/retention-candidates` (the Super Admin, `admin.hotel_form_contributors.read`) proposes, as of now and at most 100 per category, the requests each approved period has run out on (core `HOTEL_INTAKE_RETENTION_MONTHS`): `traces` (codes' claims, addresses and browsers, and consents' addresses, after 12 months), `expired_people` (people on a request still open and unsubmitted 12 months after its link expired), `closed_requests` (people and files of a rejected or revoked request 12 months after it closed), `declined_files` (files a merge declined, 12 months after) and `merged_contributors` (people on a merged request, masked 24 months after the merge), each with what it would clear. `POST …/retention-candidates/approve` (the §5.15 retention approval, `closure.approve_retention_deletion_proposed.approve`, the Super Admin's alone) takes one category and up to 100 requests; each is checked again and applied or skipped. Files are purged first through Module N's `DocumentIntakePurgeService` and the media module's `MediaIntakePurgeService` (row soft-deleted and audited `delete`, then the bytes and a photo's renditions; only what the request still owns, never what a merge filed on the hotel), so a retried approval finishes a failed one; then, under the request's lock, the files are marked deleted, the people masked as the contributor tool masks (each audited `update`) or the traces cleared, and the request audited `approve` with the category and counts. A lawyer confirms the legal minimums for logs before the first clean-up (HF-G2).
- **Exports** run in the worker through the same guard and serialiser, then strip SENSITIVE, IDENTITY, BANK and SECRET classes regardless of role (P-10), and write an audit event with filters and row count.
- **Tests are generated from the matrix.** The CSV form of permission-matrix.md §5 and §6 drives a test suite that, for every resource and principal, asserts allowed and denied actions, including URL and identifier tampering (SPEC §12).

---

## 7. Key flows

### 7.1 Subscription purchase and activation (T-3)

```mermaid
sequenceDiagram
    participant C as Client user
    participant W as web-app
    participant A as api
    participant P as Payment gateway
    participant K as worker
    participant N as Notifications
    C->>W: Choose plan
    W->>A: POST /subscriptions (plan)
    A->>A: Create subscription pending_payment, payment initiated
    A->>P: Create order (amount, currency, reference)
    P-->>A: Order id
    A-->>W: Checkout parameters
    W->>P: Hosted checkout (card data never reaches AMPM)
    P-->>K: Webhook payment.captured (signed)
    K->>K: Verify signature, idempotency on provider_ref
    K->>A: Mark payment succeeded, subscription active, starts_at and ends_at from plan
    A->>A: Recompute entitlements, write audit events
    K->>N: Confirmation to client, notice to Sales
    Note over A,K: Offline path. The client chooses bank transfer, and a pending payment waits for it with no order (D-305). Finance records the transfer as a payment row and the same activation step runs
```

### 7.2 RSVP submission through a family-group token (A-7)

```mermaid
sequenceDiagram
    participant G as Guest
    participant W as web-public
    participant A as api
    participant K as worker
    G->>W: Open invitation link with token
    W->>A: Exchange token for a short guest session
    A->>A: Check token active and not expired, bind session to family group
    A-->>W: Group members, invited functions, requested fields
    G->>W: Attendance per member, dietary, travel, added member within allowance
    W->>A: Submit response
    A->>A: One transaction: attendance rows, guest updates, rsvp_responses snapshot, audit
    A-->>W: Confirmation and contact route
    A->>K: Domain event attendance.changed
    K->>K: Recalculate function totals and menu headcounts, flag rooms and transfers, notify RSVP team
    Note over A: An AMPM-assisted phone response writes the same rows with captured_by set
```

### 7.3 Approval of a vendor proposal version (SPEC §12)

```mermaid
sequenceDiagram
    participant V as Vendor Coordinator
    participant A as api
    participant K as worker
    participant C as Client approver
    V->>A: Share proposal version 2
    A->>A: Proposal status shared, approval created for version 2, audit
    A->>K: Event approval.requested
    K->>C: Notification by preferred channel
    C->>A: Decision approved (with can_approve)
    A->>A: approval_decisions row, count against required_decisions
    A->>A: Approval approved, proposal accepted, budget line approved_amount locked, audit (one transaction)
    A->>K: Event approval.decided
    K->>V: Notification to requester
    Note over A: Creating version 3 later marks the approval superseded and requires a new one
```

Hotel proposals on a wedding are the first to run it (2a, D-317). Each kind of record registers its own subject, and the approvals module knows none of them. A budget line is the second (3a, D-322): its record is a version of the line, with the words and the amount the family was asked about, and their yes locks that amount in the same transaction. A line can also be made from a hotel proposal the family accepted (3b, D-323): the budget module reads those through the consultancy module, never from its tables, and asks nobody twice. The team sees a wedding's approvals together (TW-43, D-318), and a module above asks the approvals module whether the key ones are in: that is how a wedding may start getting ready.

The vendor proposal is the third (4d, D-332), in a module of its own above vendors and budget. Sharing names the budget line the price is for, or has the budget module plan one. An answer takes its locks in one order, whichever way it comes in: the wedding, the option, the approval, the proposal, the budget line. So two answers for vendors on the same line can't both be a yes: the first ends the question about the other, in its own transaction. The line, the option and the approvals it closes are each changed by the module that owns them.

What a vendor delivers is a module of its own too (4f, D-335), above the budget, the wedding's payments and the vendors: it owns `vendor_deliverables`. The budget module never reads the vendors. It asks through a port which vendor of a wedding a contract or an invoice may be with, and says through the same port that one was signed or ended; the delivery module answers it, and moves the vendor in the same transaction. The locks are taken in one order: the wedding, the vendor's option, then the paper.

A wedding's designs are a module of their own (5a, D-336), above the approvals, the comments and the media: it owns `design_items` and `design_versions`. It keeps no file code. `RecordPictures`, in the media module, keeps the pictures of a record that is shown to a family whole or not at all; the module that owns the record says who may, holds the record while it changes, and passes its transaction. The change reviews stand above the designs and the invitations, and read which of them a new date or place touches. What a family says of a design is kept by the comments module, as every conversation is; the designs module says who may write and on which version (5b, D-337).

Invitations are a module of their own as well (5c, D-338): it owns `invitations` and `invitation_versions`. A version of either is shown to the family, answered, replaced and taken back by the same rules, so those are kept once: the moves in `packages/policy` (`shown-versions.ts`), what an answer and a newer version do in the module `shown-versions`, which owns no table and is handed the repository of the module above it. An invitation may name one of its wedding's designs: the designs module says whether it can be named, and the invitation reads its title and the version the family agreed to through that link alone. Its pictures are copied by the media module, as rows of the invitation's own. Designs know nothing of invitations. The family's yes changes the invitation and nothing else: no recipient, no link and no message is made by it (AC-09.7). Sending is a module above this one (Phase 3).

A wedding's files are a module above all of those (5d, D-339), and it owns no table. It keeps the files that hang on nothing but the wedding, through the documents module, and lists the others by asking: the budget, the wedding's payments and the vendors' prices each answer which of their files this reader may open (`WeddingPaperSource`), by the rules their own pages use, so a file is never opened here by someone who could not open it there (AC-20.5). The programme as a file belongs to the functions module. It is made from what the family's own pages read and nothing else, so a line the team keeps to itself has no way into it (AC-07.3).

What is late on the weddings is put together by the dashboard module, a leaf that owns no table (6a, D-340). The projects module says which weddings the person may open and AMPM is working on; the tasks, the payments and the vendors each answer what of theirs is late on those, narrowed to what the person reads, by the scopes their own pages use. Nothing is stored and no job runs. It has addresses of its own (`GET /projects-admin/late` and `GET /projects-admin/weddings/:projectId/late`) and is no part of `GET /dashboard`, whose answer the phone apps in use read to the letter.

The team's calendar is put together the same way, by a leaf module of its own (6b, D-341). The projects module says which weddings the person opens, and the functions, the shifts, the visits, the tasks, the payments and the approvals each answer what of theirs falls on the days asked for, 42 at most. The same answer, from a month back to thirteen months ahead, is what a phone fetches from `GET /calendar-feeds/<secret>.ics`, with less said of each thing. That address needs no sign-in, since a calendar app has none: the secret in it is the proof, the person behind it is looked up at every request, and anything wrong with either is a 404. The secret scanner and the redactor know its shape. The web server's own access log does keep the address, so that log is to be read as holding secrets.

The reports over AMPM's weddings are the third leaf that owns no table (6c, D-342). The projects module says which weddings a report's own right reaches, and the tasks, the approvals, the budget, the payments, the vendors, their deliveries and the enquiries each answer with standings: counts and sums for the weddings asked about, never their records. A report is put together whole, 5,000 rows at most, so that its sums and its pages agree, and says so when it stops short. Every file leaves by one service: each column names the class of what it holds, only the classes the role may take are written, and the audit event is recorded before the file is answered. The rows are read when asked for; materialised views wait until the numbers need them.

AMPM's books for its accountant are put together in the same leaf (6d, D-343): the invoices, the payments ledger and the costs each answer for some days, and the leaf writes them as the sheets of one Excel workbook, with what they come to first. The books are never cut short: past 10,000 rows a sheet, the request is refused and asks for fewer days. The workbook is written by a small module of AMPM's own (`apps/api/src/common/workbook`), with texts kept as texts, so nothing in a name or a reference can run as a formula.

### 7.4 Signed document download

```mermaid
sequenceDiagram
    participant U as Any principal
    participant A as api
    participant S as Object storage
    U->>A: GET /documents/{id}/download
    A->>A: Policy pipeline on the owning record and visibility class
    alt Allowed
        A->>A: Insert document_access_links (15 minutes), audit if restricted
        A->>S: Pre-sign URL for the object key
        A-->>U: 302 to the signed URL
        U->>S: Fetch within 15 minutes
    else Not allowed or not visible
        A-->>U: 404
    end
```

### 7.5 Daily hotel freshness job (SPEC §8)

The worker runs once a day: for each `hotel_verifications` row older than `maxAgeDays` in configuration `hotel.verification_policy`, set the verification and dependent rate cards to `stale`, refresh `hotels.last_verified_at`, rebuild the hotel search view, and notify the Hotel team of what needs re-verification. Stale rate items render with the stale label and are never presented as confirmed. Recording a verification sets its `next_due_at` (the verified date plus `maxAgeDays`) and refreshes `hotels.last_verified_at` in the same transaction, so the hotel's date never waits for the job.

---

## 8. Data layer

- **Schema source.** data-model.md is the design; `schema.prisma` is derived from it at the start of Phase 1 and the two are maintained together. Field types, enumerations and constraints come from field-matrix.md.
- **Keys and indexes.** UUID v7 primary keys (time-ordered, index-friendly). Every foreign key is indexed. Composite indexes on (`project_id`, `status`) for project-owned tables, partial indexes on `deleted_at IS NULL`, unique constraints as listed in the data model (for example `saved_hotels` on account and hotel, `guest_function_attendance` on guest and function).
- **Partitioning.** `audit_events` and `notifications` are partitioned by month from day one (T-7). Nothing else needs partitioning at the sized volumes.
- **Soft delete.** A Prisma client extension adds `deleted_at IS NULL` to every read and converts deletes to updates; retention jobs are the only code path that deletes rows.
- **Money.** `numeric(14,2)` with a currency column; no floating point anywhere in the money path; totals computed in the database or with decimal arithmetic (T-8).
- **Search.** A maintained search view over hotels, `hotel_search` (a raw SQL migration, D-224), built from CLIENT text only: the name and brand, the destination and the hotel's locality, its live venues' names and descriptions, its cuisines and its client description, weighted in that order, in a `tsvector` column with a trigram index beside it. A search matches the words (stemmed) or the text as written, and only when nothing matches so a near spelling; results rank by relevance. Reach and the filters for destination, capacity, room count, verified-rate status, venue setting (on the same venue as the capacity) and the client's own shortlist run as ordinary SQL on `hotels` (D-226); a client may sort by relevance, name or most recently verified, and a search sorted another way keeps its matches in that order. The worker rebuilds the view when the catalogue has changed (checked every ten minutes) and daily regardless; a search checks first too, so an edit is found at once.
- **Reporting.** Dashboards read from materialised views refreshed by the worker; heavy exports and finance reports move to a read replica when load requires it.
- **Demo isolation** (A-28). Repository scoping by `is_demo`; a nightly job restores demo accounts and the sample wedding from a seed snapshot.
- **Migrations.** Expand and contract: add columns and tables first, deploy code that writes both, backfill, then remove the old shape in a later release. No destructive migration ships with the code that depends on it.
- **Time.** Stored in UTC; displayed in `wedding_projects.timezone` (T-8).

---

## 9. Background jobs

All jobs are idempotent (safe to run twice) and record their outcome. The worker takes its first job once every module has started, so a job that waited over a restart finds every send gate and follower in place (D-441). Source references point to permission-matrix.md §8.

| Job                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   | Trigger                                                         | Idempotency key          | Retry                                        |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------- | ------------------------ | -------------------------------------------- |
| Payment webhook processing                                                                                                                                                                                                                                                                                                                                                                                                                                                            | Gateway webhook                                                 | `provider_ref`           | Exponential backoff, dead-letter after 5     |
| Subscription expiry and notices                                                                                                                                                                                                                                                                                                                                                                                                                                                       | Daily                                                           | subscription id and date | Next day                                     |
| Hotel freshness and search view rebuild                                                                                                                                                                                                                                                                                                                                                                                                                                               | Daily and on hotel change                                       | hotel id and date        | Next run                                     |
| Notification dispatch (`notification.send`): five messages at a time, each given at most 15 seconds of silence from the mail server (D-453) | Queue on domain events | notification id | Four more tries over two and a half minutes, then failed (D-452) |
| Messages left waiting (`notification.sweep`, D-452): queues again a message that was written down over two minutes ago and that the queue has lost. One that is past its use by then is not sent any more: a code after 5 minutes, a password link after an hour, anything else after a day | Every minute, worker only | notification id, as when it was first queued | Next minute |
| Messages to guests (`guest_messages.send`, D-372): hands over the messages whose time has come, between 09:00 and 21:00 in India only; each then goes through a queue of the guests' own, 8 a second | A batch is sent; every minute | message id, held by one run | Next minute; given up after a day |
| Reminders to guests (`guest_messages.reminders`, D-375): sends the reminder the RSVP team chose to the homes that have not answered, on the days of configuration `guests.reminders`, none after the last day to answer, on hold or after the wedding | Every day at 09:02 in India   | household and day, worked out from what it was sent | Next day, when what is due is still due |
| People who have a room and no longer come (`rooms.people_dropped`, D-383): tells the hospitality team of the wedding, else whoever runs it, all of a wedding's together | Every 5 minutes | `room_allocation_occupants.dropped_told_at`, claimed before it is told | Next run |
| People whose seat in a car is not right any more (`travel.rides_changed`, D-388): they no longer come, or travel on another day, at another time or not at all. Tells the hospitality team of the wedding, else whoever runs it, all of a wedding's together | Every 5 minutes | `transfer_passengers.change_told_at`, claimed before it is told | Next run |
| Rooms that go back to a hotel (`rooms.release_reminders`, D-382): tells whoever runs the wedding and the Hotel team, as many days before as configuration `rooms.release` says, none on hold or after the wedding | Every day at 09:20 in India | `room_blocks.release_reminded_at`, claimed before it is told | Next day, until the deadline is past |
| Exceptions whose time is up (`readiness.exceptions_end`, D-402): opens the check again, puts its function's readiness back and tells whoever sees to it and whoever runs the wedding | Every 5 minutes | `checklist_items.exception_status`, read again under the wedding's lock | Next run |
| Delivery status intake                                                                                                                                                                                                                                                                                                                                                                                                                                                                | Provider webhooks                                               | provider message id      | Backoff                                      |
| Attendance recalculation (totals, headcounts, room and transfer flags)                                                                                                                                                                                                                                                                                                                                                                                                                | Event attendance.changed                                        | guest and function       | Immediate retry, then alert                  |
| Looking again at a large change (`weddings.review_change`, D-327): one task for each person it touches; an hourly run gives out what was left over                                                                                                                                                                                                                                                                                                                                    | A large change is noted; hourly                                 | change id                | Immediate retry                              |
| Overdue surfacing (tasks, milestones, vendors, readiness)                                                                                                                                                                                                                                                                                                                                                                                                                             | Hourly                                                          | none, read-only          | —                                            |
| Serious incidents nobody has (D-411)                                                                                                                                                                                                                                                                                                                                                                                                                                                  | Every minute, while the wedding day is on                       | none                     | The next run finds them again                |
| Media processing (images, video callbacks)                                                                                                                                                                                                                                                                                                                                                                                                                                            | Upload event                                                    | storage key              | Backoff                                      |
| Import apply (guest and vendor imports; a staff hotel import applies inside its own request, D-181)                                                                                                                                                                                                                                                                                                                                                                                   | Import job status applied                                       | import job id            | Manual                                       |
| Expired import previews: clear a staff hotel import preview's stored rows once it is past 24 hours (D-181)                                                                                                                                                                                                                                                                                                                                                                            | Daily                                                           | job name and date        | Next day                                     |
| Abandoned hotel form codes (`hotel_form.challenges.retire_expired`, D-189): retire every code challenge whose code expired unused, clearing its claim (the claimant's name, designation and mobile); a challenge whose five tries ran out is retired at once by the verify                                                                                                                                                                                                            | Hourly at :17, worker only                                      | job name and UTC hour    | Next hour                                    |
| Approval reminders (`approvals.reminders`, D-317): remind each of a wedding's family who may answer and has not, a set number of days before the day asked for (`approvals.policy`); one reminder per approval, none while the wedding is on hold; the team may also send one a day by hand (D-318)                                                                                                                                                                                   | Daily at 03:30 UTC, worker only                                 | approval id (`reminded_at`)| Next day                                     |
| Export build                                                                                                                                                                                                                                                                                                                                                                                                                                                                          | User request                                                    | export request id        | Manual                                       |
| Copies of older photos (`media.renew_copies`, D-469): makes the lighter copies of photos kept before there were any, 500 a night, and takes the old copies away; finds nothing once all are done | Every day at 02:10 in India | `media_assets.web_key`; the file's rows are held as an upload holds them | Next night |
| Retention (`retention.proposals`, D-395): finishes what a Super Admin agreed to and could not be deleted at once, then writes down what was kept as long as configuration `retention.periods` says (identity documents, a wedding's guests, closed leads) and tells the Super Admins of what is new, and once a week of what is late. It deletes nothing nobody agreed to. The demo reset is a job of its own | Every day at 09:40 in India | one open row for each wedding and kind, or lead, in `retention_proposals`; `reminded_at`, claimed before it is told | Next day; a yes that still can't be carried out marks the run failed |
| The end of a family's reading (`closing.reading_ends`, D-429): of closed weddings, tells the family once, `remindDays` before their last day (`wedding_day.closing`), and the day after it the Project Manager, until somebody asks to archive it, and then the Super Admins, until one of them answers; nobody hears of the same wedding more often than every 30 days. It archives nothing itself | Every day at 09:50 in India | the notices already written for that wedding since it was closed or let read again | Next day |
| Backup verification                                                                                                                                                                                                                                                                                                                                                                                                                                                                   | Weekly                                                          | date                     | Alert                                        |
| Nightly backups (`system.backup_check`, D-451): looks for the newest good copy of the database (`backup.pgbackrest`) and, where the server keeps them, of the stored files (`backup.media`) on `job_runs`; one older than 26 hours is told to the Super Admins in the app and by email, once a day until there is a new one. A server that has made none yet gets the same 26 hours from the check's first run | Every hour at :10, worker only, production only | the notices already written about that last good copy | Next hour |
| Disk space check (`system.disk_check`, D-177): free space where uploads are stored, which on the production box is the one disk under the media, the WAL archive, the backups, nginx's upload buffer and Docker, against configuration `storage.disk_guard`; alerts the Super Admin and the Hotel team in-app and by email on a move to a worse level and at most once a day per level after that, with one in-app notice on recovery, reading its alert history back from `job_runs`; while a wedding is live it warns at twice the level and again after three hours (D-431) | Every 15 minutes, worker only                                   | job name and UTC minute  | Next run; a failed measurement alerts no one |

---

## 10. Integration plan

Each integration is one adapter with one provider behind it. "Data crossing" lists the minimum the provider receives; nothing else leaves the platform. "Lead time" is the onboarding AMPM must start early because it does not depend on code.

| Integration            | Purpose                                               | Provider (decision)                                     | Data crossing the boundary                                                   | Authentication                              | Failure handling                                                                                                  | Phase                       | Lead time and owner                                                                          |
| ---------------------- | ----------------------------------------------------- | ------------------------------------------------------- | ---------------------------------------------------------------------------- | ------------------------------------------- | ----------------------------------------------------------------------------------------------------------------- | --------------------------- | -------------------------------------------------------------------------------------------- |
| Payment gateway        | Subscription and milestone payments, refunds          | Razorpay (T-3)                                          | Amount, currency, order reference, payer email and phone; never card details | API key pair; webhook signature             | Idempotent webhooks; daily reconciliation of gateway settlements against `payments`; manual recording as fallback | 1                           | Business KYC and bank verification, 1 to 2 weeks; AMPM account                               |
| Email                  | Transactional email and notifications                 | Amazon SES (T-4)                                        | Recipient address, template content                                          | IAM role; DKIM, SPF, DMARC on AMPM's domain | Bounce and complaint webhooks update `notifications`; suppression list                                            | 1                           | Domain DNS and production-access request, days; AMPM domain owner                            |
| WhatsApp               | Client and guest notifications, RSVP links, reminders | WhatsApp Business Platform through a provider (T-4)     | Phone number, approved template parameters                                   | Provider API key; webhook signature         | Opt-in required; template rejection falls back to SMS or email; a message Meta took and could not deliver goes by email (D-439)                            | 1 for clients, 3 for guests | Meta business verification and template approval, 2 to 6 weeks (RK-4); AMPM business manager |
| SMS                    | OTP and fallback notifications                        | Indian provider with DLT (T-4)                          | Phone number, registered template text                                       | API key                                     | Separate OTP route; delivery status intake                                                                        | 1                           | DLT entity, header and template registration, 2 to 4 weeks; AMPM as the registered entity    |
| Video delivery         | Hotel clips                                           | None: AMPM's media store (T-1 row 8, D-248)             | Nothing leaves AMPM                                                          | Signed, expiring links                      | —                                                                                                                 | 1                           | —                                                                                            |
| Maps                   | Links out from hotel pages                            | None: Google Maps opens (D-248)                         | Nothing until the client taps the link                                       | None                                        | —                                                                                                                 | 1                           | —                                                                                            |
| Monitoring and errors  | Logs, metrics, traces, errors                         | CloudWatch, Sentry                                      | Scrubbed logs; no restricted fields                                          | IAM, DSN                                    | —                                                                                                                 | 1                           | Days                                                                                         |
| Calendar               | Schedules and deadlines in staff calendars            | ICS feed first; Google Calendar sync later (GP-28)      | Event titles and times only                                                  | A private feed URL per user, which the person can end (D-341) | Feed unavailable means nothing lost                                                                               | 2                           | —                                                                                            |
| Accounting export      | Hand finance records to AMPM's accountant             | Excel workbook (D-343); Tally XML if AMPM uses it (Q16)| Invoices, payments, cost entries for Finance only                            | Export pipeline (§6)                        | —                                                                                                                 | 2                           | Confirm the accounting tool                                                                  |
| External hotel systems | Live availability or rates from hotels                | None in v1 (GP-39); boundary documented as manual       | —                                                                            | —                                           | —                                                                                                                 | Later                       | Confirm whether any hotel partner offers an API                                              |
| Website analytics      | Marketing measurement                                 | Privacy-respecting analytics on public pages only (Q12) | Page views; no identifiers from portals                                      | —                                           | —                                                                                                                 | 1                           | Confirm consent banner wording (Q17)                                                         |

Integration rules:

- Provider credentials live in Secrets Manager and are injected at runtime; no credential is ever in the repository or in a container image.
- Every webhook endpoint verifies the provider signature, records the raw event, and processes it through an idempotent job.
- Every adapter has a sandbox or test-mode configuration for development and staging; real providers are used only in production.
- Each adapter ships with a contract test that runs against the provider's sandbox in CI.

---

## 11. Security and privacy controls

Mapped to SPEC §10 and the audit's compliance findings. Controls are listed by layer; each names what implements it.

| Layer                     | Control                                                                                                                                                                                                                                                                                                                                                                     | Implementation                           | Reference                      |
| ------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------- | ------------------------------ |
| Transport                 | TLS 1.2 or higher everywhere, HSTS, no plain HTTP                                                                                                                                                                                                                                                                                                                           | Load balancer and CDN policies           | SPEC §10 encryption in transit |
| Authentication            | Argon2id password hashing; authenticator app mandatory for staff; optional phone OTP for clients; account lockout and rate limits on sign-in and OTP; session rotation on privilege change; device and session list with revoke                                                                                                                                             | API auth module (T-6)                    | Q13, GP-31                     |
| Authorisation             | Policy pipeline (§6); serialisers per class; generated tamper tests; optional PostgreSQL row-level security                                                                                                                                                                                                                                                                 | API and test suite                       | SPEC §6.1, §12                 |
| Input handling            | Schema validation on every request body and query; parameterised queries only; output encoding; CSRF protection through SameSite cookies plus a token on state-changing forms; content security policy without inline scripts                                                                                                                                               | NestJS validation pipes, Next.js headers | GP-37                          |
| Abuse protection          | Per-IP and per-principal rate limits in Redis; WAF managed rules; a low-friction bot check on public forms (AMPM to confirm the vendor)                                                                                                                                                                                                                                     | Edge and API                             | GP-37                          |
| Files                     | Type detection by content, size limits per document type, antivirus scan in the worker before a file becomes downloadable, metadata stripping from images, private buckets, 15-minute signed URLs, separate restricted store and key for identity documents                                                                                                                | Worker and storage policies              | SPEC §10 private file storage  |
| Secrets and keys          | Secrets Manager with rotation; three customer-managed keys; no secrets in code or images                                                                                                                                                                                                                                                                                    | Infrastructure                           | GP-37                          |
| Encryption at rest        | Database, storage and volumes encrypted with customer-managed keys; backups encrypted                                                                                                                                                                                                                                                                                       | RDS, S3, EBS settings                    | SPEC §10                       |
| Logging and audit         | Structured application logs with personal data scrubbed, retained 90 days; `audit_events` append-only and retained per policy; identity-document reads and break-glass reads alert                                                                                                                                                                                          | Logging middleware, worker               | SPEC §10 audit trail           |
| Supply chain              | Dependency and container image scanning in CI; pinned versions; signed images                                                                                                                                                                                                                                                                                               | GitHub Actions                           | GP-37                          |
| Testing                   | Authorisation suite generated from the permission matrix; penetration test before launch and annually                                                                                                                                                                                                                                                                       | CI, Phase 5                              | SPEC §11 Phase 5               |
| Personal data (DPDP 2023) | Consent captured on the enquiry form and at RSVP with a plain notice; purpose limitation through field classes; data principal requests (access, correction, erasure) handled through support tooling with Super Admin action and audit (a guest's own through `modules/guest-data`, which asks one record of every module that holds something of guests, D-394); retention jobs that propose and a Super Admin who agrees (A-17, D-395); breach runbook naming who notifies the Board and affected people; a grievance contact in the privacy notice | Product and operations                   | GP-40, Q17                     |
| Identity documents        | Never Aadhaar; minimum fields; restricted store; deletion proposed from checkout plus 30 days and approved by a Super Admin (Q17); every read audited and told                                                                                                                                                                                                                                                        | A-8, P-5                                 | GP-41, Q8                      |
| Payments                  | Hosted checkout; card data never enters AMPM systems; smallest PCI self-assessment scope                                                                                                                                                                                                                                                                                    | T-3                                      | Q2                             |

---

## 12. Environments, delivery and operations

### Environments

| Environment | Purpose                                                     | Data                                            | Access                                              |
| ----------- | ----------------------------------------------------------- | ----------------------------------------------- | --------------------------------------------------- |
| Development | Developer machines and a shared cloud sandbox               | Synthetic seed only                             | Developers                                          |
| Staging     | Production-like; acceptance testing; demo content rehearsal | Synthetic and anonymised; never real guest data | Developers, AMPM testers                            |
| Production  | Live                                                        | Real                                            | Operations; AMPM staff through the application only |

### Delivery

- Trunk-based development with short-lived branches; every pull request runs lint, type checks, unit tests, the generated authorisation suite and contract tests.
- Merges deploy to staging automatically; production deploys from a tagged release after AMPM acceptance on staging.
- Database migrations run as a release step using expand and contract (§8); a release is reversible by redeploying the previous image because the schema stays compatible across one release. A value only the new release writes, such as a new enum value, can still break the previous image's reads, so such a release names in its data-model note the rows a rollback must remap first (the venue types of D-178).
- **Deployment freeze** while any wedding project is in `live` status (T-14); hotfixes only, with the project lead informed. As built (D-431), `deploy/wedding-freeze.sh` asks the production database before anything is built, a demo's wedding never counts, an urgent fix needs `AMPM_HOTFIX` with a reason that is kept, and going back (`deploy/roll-back-prod.sh`) is never refused.
- Feature flags are rows in `configurations`, so a feature can be switched off without a deploy.

### Backups and disaster recovery (T-13)

| Asset                            | Mechanism                                                                              | Recovery point | Recovery time | Verified by                          |
| -------------------------------- | -------------------------------------------------------------------------------------- | -------------- | ------------- | ------------------------------------ |
| Database                         | Continuous point-in-time recovery, 35 days; daily snapshot copied to the second region | 15 minutes     | 4 hours       | Quarterly restore drill into staging |
| Object storage                   | Versioning plus cross-region replication; lifecycle rules per retention class          | Minutes        | Hours         | Quarterly sample restore             |
| Configuration and infrastructure | Terraform state and repository                                                         | Last commit    | Hours         | Environment rebuild drill annually   |
| Secrets                          | Secrets Manager replication                                                            | Immediate      | Minutes       | —                                    |

### Monitoring and on-call

- Service-level objectives from T-12; alarms on error rate, latency, queue depth, failed jobs, failed notifications, webhook failures, backup failures and certificate expiry.
- Wedding-day mode: while a project is `live`, alert thresholds tighten and the on-call engineer is named to the project lead. The API's metrics say so as `ampm_wedding_live`, which the `Wedding*` rules read, and the worker's disk check warns at twice the usual level (D-431). What the team does when AMPM itself is down is one printed page, [wedding-day-on-paper.md](wedding-day-on-paper.md).
- A status page for AMPM staff.

### Maintenance and support

- Monthly patch window announced in the team workspace; dependency updates reviewed weekly; major framework upgrades planned per quarter.
- Support tiers to be agreed in the maintenance contract: response within one hour for incidents during live weddings, next business day otherwise.
- Handover documentation (SPEC §14): runbooks for every job and integration, environment rebuild, restore procedure, key rotation, and the data principal request procedure.

### Capacity and running cost

At T-7 sizing the production footprint is: two small web services, one API service with two tasks, one worker service, a Multi-AZ PostgreSQL instance of moderate size, a small Redis, three storage buckets with CDN, monitoring, and the provider accounts. Indicative infrastructure run cost in year one, before WhatsApp conversation fees, SMS, payment gateway charges and video streaming volume, is in the region of USD 450 to 900 per month. This is an order of magnitude for planning only; the priced bill of materials belongs to the estimate deliverable and depends on Q15.

---

## 13. Build-out by phase

Aligned to SPEC §11 as adjusted by A-10.

| Phase              | Infrastructure stood up                                                            | Integrations live                                                         | Modules delivered                                                                                  | Exit check (SPEC §11)                                                                          |
| ------------------ | ---------------------------------------------------------------------------------- | ------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------- |
| 1 Foundation       | Full production topology (T-10), CI and CD, backups, monitoring, staging           | Payment gateway, email, SMS, WhatsApp for clients, video, maps, analytics | Kernel, CRM and subscriptions, hotels, consultancy, documents and media, public content, demo mode | Lead-to-subscriber journey tested; private data protected; generated authorisation suite green |
| 2 Wedding planning | Read replica if reporting needs it; calendar feed                                  | Accounting export                                                         | Projects, functions, budget, vendors, creative and approvals, tasks, invitations                   | A sample wedding planned and approved end to end                                               |
| 3 Guest operations | Restricted identity store and key; WhatsApp templates for guests                  | WhatsApp for guests                                                       | Guests and RSVP, logistics, menus, identity documents                                              | Guest data flows into operational reports                                                      |
| 4 Live execution   | Service worker and offline caches (T-11); wedding-day monitoring mode              | —                                                                         | Run-of-show, readiness, artists and production, staffing, incidents, closure                       | A simulated event managed through closure, including offline cue updates                       |
| 5 Stabilisation    | Row-level security hardening; penetration test; restore drill; accessibility audit | —                                                                         | Reports and exports completed                                                                      | Critical defects resolved; launch checklist signed                                             |

Before Phase 1 code starts, AMPM must open the accounts the integrations need (payment gateway, WhatsApp business manager, SMS DLT, cloud account under AMPM's ownership per SPEC §13) because their lead times exceed the first sprint.

---

## 14. Architecture risks and mitigations

| Risk                                                                       | Mitigation                                                                                                                                   |
| -------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| WhatsApp and SMS onboarding lead times delay guest communications (RK-4)   | Start registrations before development; email and tokenised links work without them                                                          |
| Media storage and streaming cost grows with hotel videos and wedding films | Lifecycle rules per retention class; streaming provider with predictable pricing; upload size limits                                         |
| Offline sync conflicts on wedding day                                      | Read-mostly caches; queue only incident reports and cue status; server wins on status transitions; conflict log reviewed by the project lead |
| Cloud lock-in                                                              | Containers, PostgreSQL, S3-compatible storage and Terraform keep the platform portable to another Indian region or provider                  |
| Single-team knowledge                                                      | Runbooks and handover documentation are Phase deliverables, not afterthoughts (SPEC §14)                                                     |
| Policy drift between the permission matrix and the code                    | Tests generated from the matrix fail the build when they diverge                                                                             |

---

## 15. Decisions for AMPM that this plan depends on

In addition to the Tier 1 questions in the audit:

1. **Cloud account ownership** (SPEC §13 technology ownership): the AWS account, domains and provider accounts should be created in AMPM's name with the development team as delegated administrators (T-2).
2. **Payment provider and mode** (Q2, T-3).
3. **Messaging providers and whether WhatsApp is in Phase 1** (Q11, T-4).
4. **Public website analytics and bot protection vendors** (Q12).
5. **Accounting tool** for the finance export (Q16). An Excel workbook until AMPM names one (D-343).
6. **Availability, support and on-call expectations** (T-12, T-14), which drive the maintenance contract.
7. **Offline requirement on wedding days** (Q1, T-11).
8. **Data residency confirmation** that an Indian region satisfies AMPM's and its clients' expectations (Q14, T-2).
