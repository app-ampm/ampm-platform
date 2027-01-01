# Phase 1 completion plan

**Date:** 16 December 2026 · **For:** the developer (AMPM's one-person team with Claude Code, D-012) · **Status:** proposed

This plan finishes Phase 1 (Foundation) as a whole product: a prospect enquires, takes the demo, subscribes, discovers hotels, asks AMPM for help, decides on a proposal and books, while the team runs every step from the app.

D-204 moves launch testing to one testing phase before launch: the HF-G gates, the G1 test pack, load and accessibility, and AMPM's acceptance run. AMPM decided (Q10) that the whole first release goes live at once. Every pull request still keeps `pnpm check` and CI green, with unit and e2e tests for what it adds.

## 1. Where Phase 1 stands

The audit was taken on `main` at `b5b9ac00`, 16 December 2026. Three independent readers covered screens, flows and data, and integrations; the main claims were then re-checked in the code.

| Area | Built | Partly | Missing |
|---|---|---|---|
| Screens (55 in the plan) | 27 | 18 | 10 (incl. 1 placeholder) |
| Flow 1, enquiry to demo to subscription | lead, convert, pay, activate, expire | wedding details on self-purchase | demo sign-in, demo landing, call request |
| Flow 2, discovery and assistance | search to booking, all statuses | client notices (written, never shown) | staff create an enquiry for a client |
| Flow 11, sign-in | staff, client, activation, reset, lockout | consent and remember-device | access help, new-device notice |
| Flow 12, entitlement changes | expiring, expired | banner, renew action | suspend, resume, cancel, account suspension |
| Data model (Phase 1 tables) | 48 of 50, every column and status matches | | `conversations`, `messages` (chat) |
| Background jobs (Phase 1 rows of architecture §9) | 8 | 3 | 3 (search view rebuild, delivery status intake, lead retention) |
| Integrations (11) | identity, email, bot check, SMS adapters | Razorpay (test keys), video, maps (link-out), monitoring (config only) | WhatsApp, push, analytics, hotel search view |

**What is solid:** hotels, rates and media; the hotel information form; consultancy from enquiry to confirmed booking; CRM from lead to paid subscription; the admin console; the permission engine. Every Phase 1 status list matches the design value for value.

**What breaks the journey today:**

1. A prospect cannot take the demo on production. Nothing creates a demo user, and client sign-in accepts only `userType client` (`credentials.repository.ts`).
2. Clients never see a notification. Every client notice is written in-app, but `GET /notifications` is staff-only and there is no client inbox (CP-39).
3. Live chat does not exist: no tables, gateway or screens (AMPM asked for it, Q20).
4. A subscription can only be bought, paid and expired. Suspend, resume and cancel have no endpoints, account suspension is hard-coded off (`principal.service.ts`), and clients see no expiry date or renew prompt.
5. Search matches hotel names only (`hotels.repository.ts`), where the design asks for a full-text and trigram search view.

## 2. What "complete" means here

- **In scope:** every Phase 1 screen, flow step, job and integration in the build plan (§3, Phase 1), minus what a decision removed.
- **Removed by decision, not planned:**
  - the hosted demo or test stack (D-144);
  - website editing (Q12);
  - online milestone payments and GST invoicing (Q10);
  - a demo expiry date (Q3: no time limit);
  - native in-app Razorpay (web-first);
  - the guest token (Phase 3);
  - the project closure window (needs Phase 2's wedding projects).
- **Blocked only on AMPM's accounts:** the adapter is built now against the provider's sandbox and switched on when the account exists:
  - SMS: DLT registration and a provider (adapters already built, D-147);
  - Razorpay live keys: KYC;
  - WhatsApp: Meta business verification, 2 to 6 weeks, start now;
  - push: an Expo account, an APNs key and Firebase;
  - legal text: privacy, terms and refund wording;
  - real photographs for the site.
- **Testing:** in the testing phase (D-204), not here.

## 3. The work, in eight workstreams

Workstreams run one at a time, in this order. Each is cut into slices, and each slice ends in something you can click through (the house method, `docs/CONTRIBUTING.md`):

> Zod contract → matrix row → Prisma → API → hook → screen → tests.

Sizes are in developer-days at the build plan's rates. The measured pace on the hotel form was several times faster: 57 planned days were built in about ten working days. Read the sizes as relative weights.

### W1 · The demo, end to end (Flow 1) · about 7 days

The journey's first break. Q3: Sales authorises the demo, the prospect signs in by mobile code, it has no expiry, it shows three locations with one real hotel each at indicative prices, and it offers an optional 15 to 20 minute call.

| Slice | What |
|---|---|
| 1a | **Grant demo** on the lead (TW-11) by SM or SA. It creates the demo user (`userType demo`) and its demo account against the lead (the shape `upsertDemoAccount` seeds), with an audit row and a lead activity. Revoke demo. Client sign-in accepts demo users. |
| 1b | **DM-01 demo landing:** a per-principal banner (from `isDemo`, replacing the build flag), "what is included", and **Talk to AMPM / request a call** (a `call_request` lead activity plus a notice to the lead owner). |
| 1c | **Demo content managed by the admin:** demo caps in configuration (3 locations × 1 hotel), the hotels list's bulk demo visibility (TW-21), and indicative prices on demo hotels. |
| 1d | **Demo to client:** when a demo prospect subscribes, the same person becomes a client with no second invitation. Their saved hotels and requests carry over. |

### W2 · Notifications people can see · about 5 days

Every later workstream sends notices, so this comes early.

| Slice | What |
|---|---|
| 2a | **Own-notices API for every principal type:** list, unread count, mark read and mark all read; the matrix row for clients. |
| 2b | **CP-39 client inbox** with a badge in the portal header, linking each notice to its subject (enquiry, proposal, subscription). |
| 2c | **Notification preferences** API and screens, for clients (CP-39) and staff (Settings). Per event and channel, with the mandatory events locked on. A WhatsApp opt-in is recorded with its consent version. |
| 2d | **Delivery status intake:** a Resend webhook for bounces and complaints, signature-verified and idempotent, which marks the row and stops sending to a bounced address. |

### W3 · Subscription lifecycle and the client's own account (Flow 12, CP-01, CP-11, TW-14, TW-92) · about 9 days

| Slice | What |
|---|---|
| 3a | **Suspend, resume and cancel** through `assertSubscriptionMove`, with the Flow 12 notices to the client, Sales and Finance. A worker job cancels `pending_payment` rows left behind. |
| 3b | **Account suspension:** a status route (SA, Finance), sign-in refused and sessions revoked, and `principal.suspended` read from the account. |
| 3c | **TW-14 subscription detail screen:** history, payments, the moves above, extend (SA). |
| 3d | **Client side:** the expiry date and an expiring/expired banner with Renew on CP-01 and CP-11, payment history on CP-11, and the **"Your wedding" step** after a self-purchase (couple names, locations, tentative dates, contact). The contract grows with it. |
| 3e | **TW-92 plans:** list, create, edit and retire plans (SA). PUB-07 and CP-11 read all active plans instead of one price. |

### W4 · Live chat (Q20, CP-42, TW-98) · about 14 days

The largest piece, and the first real-time one. Rule `api.md`: a WebSocket gateway on the API with Redis as the bus, the same principal and permission checks on every socket event.

| Slice | What |
|---|---|
| 4a | **Data and API:** `conversations` and `messages` (module Q of the data model), matrix rows, REST history with cursor paging, and assignment to a staff member. |
| 4b | **Gateway:** socket authentication from the session, rooms per conversation, Redis fan-out across API processes, typing and read receipts, rate limits. |
| 4c | **Client chat (CP-42):** on the portal home (Q20: "live chat on the home page"). Its entry points are hotel detail ("Ask a question") and enquiry detail; there are unread badges, and an email fallback when the client is offline. |
| 4d | **Staff console (TW-98):** a queue of open conversations, assign and transfer, a client sidebar (account, subscription, enquiries), canned replies. |
| 4e | **Turn into a request:** a message becomes a hotel-assistance enquiry, with the conversation linked. Phase 2's tracked requests attach here later. |

### W5 · Discovery and assistance, finished (Flow 2, CP-03 to CP-10) · about 11 days

| Slice | What |
|---|---|
| 5a | **Hotel search view:** a full-text and trigram index over name, destination, description, venues and food, as a raw SQL migration. A worker rebuilds it on hotel change and daily. The repository switches to it, with relevance sort. |
| 5b | **CP-04 filters** (indoor/outdoor venue, sort, saved only) and the **CP-03 destination About** section (description, season, getting there). |
| 5c | **CP-07 assistance request, full:** several hotels or "help me choose", the services step from `service_types` (chargeable or included), save as draft. Request from the CP-06 compare table. |
| 5d | **CP-10 proposal screen:** the proposal document to download through a signed link, validity and expiry, and a comment thread on the proposal. |
| 5e | **Staff create an enquiry for a client** (§7 `draft → submitted` by SM or HT), and the client's withdrawal brought under §7 with an audit row. |

### W6 · Sign-in, finished (Flow 11, AUTH-02, -04, -06) · about 4 days

| Slice | What |
|---|---|
| 6a | **AUTH-04 access help:** a form on both sign-in screens that creates a Sales follow-up. It is bot-checked and rate-limited. |
| 6b | **Consent:** privacy and terms accepted at activation and at a client's first sign-in, with the version recorded and a new version asked for again. **Remember this device** on client sign-in. |
| 6c | **New-device sign-in notice,** and the invitation and reset tokens moved from `?token=` to the URL fragment. |

### W7 · The team workspace, finished (TW-01 to TW-93) · about 11 days

| Slice | What |
|---|---|
| 7a | **TW-01 dashboard** per role: new leads, enquiries waiting on AMPM, stale rate cards, subscriptions expiring, unanswered chats. Each card opens its filtered list. Signed-in staff land here. |
| 7b | **Leads (TW-10, TW-11):** a manual New lead (the API exists), filters, bulk assign, and the questionnaire tab. |
| 7c | **Hotels (TW-21 to TW-24):** filters by freshness, destination and status; the **TW-24 verification queue** across hotels; rate cards retire and "duplicate for next season"; "preview as client" on hotels and enquiries. |
| 7d | **TW-93 reference data:** lead sources, service types and their chargeable flag. **TW-44 documents:** one list across owners, with visibility and access links. |
| 7e | **TW-80 ledger:** reconciliation against Razorpay settlements, a daily job and a mismatch list (Q3 offers no refunds, so there is no refund flow). **TW-15:** agreements for every service type, not only hotel enquiries. |

### W8 · Public site, channels and the safety net · about 12 days

| Slice | What |
|---|---|
| 8a | **Public site:** a page per destination (PUB-04) from the destinations data; PUB-07 plans from all active plans; legal pages laid out to receive AMPM's text, plus a refund page ("no refund", Q3); `robots` and `sitemap` ready for launch; privacy-respecting analytics with the CSP updated. |
| 8b | **WhatsApp adapter** (a BSP, template mapping, opt-in respected) against the sandbox, with a contract test. |
| 8c | **Push:** a device-token table and endpoints, an Expo push adapter, registration and the permission prompt in the app. |
| 8d | **Monitoring:** error tracking in API, web and app; an API `/metrics` endpoint; an uptime probe. Production refuses `rzp_test_` keys. The sprint-2 spike routes leave production builds. |
| 8e | **Maps and video:** static map images on hotel and destination pages, or a recorded decision that link-out is enough; the same for a video provider versus the current self-hosted video. |

**Total:** about 73 developer-days at the plan's rates.

## 4. Order and why

W1 → W2 → W3 → W4 → W5 → W6 → W7 → W8.

- **W1 to W3** repair the journey's breaks in the order a client meets them: demo, then hearing back, then the account.
- **W4 (chat)** comes once notifications exist, so an offline client hears about a reply.
- **W5 to W7** complete what already works.
- **W8** is the outward layer and the safety net before the testing phase.

## 5. Questions for the developer before the slices they affect

| Before | Question | Proposal |
|---|---|---|
| W1 | Who may grant a demo? | Sales Manager and Super Admin, as Flow 1 says ("Sales authorises"). |
| W3 | Can Sales suspend or cancel, or only Finance and Super Admin? | Finance and Super Admin, per §7. |
| W4 | Is chat open to demo prospects and to visitors on the public site, or only to signed-in clients? Staffed hours and an out-of-hours message? | Signed-in clients and demo prospects; the site keeps the contact form; hours set in configuration. |
| W4 | In Phase 1, what does "turn into a request" create? | A hotel-assistance enquiry; tracked requests arrive with Phase 2. |
| W8 | Analytics provider, maps (static images or link-out), video provider (or self-hosted as final)? | A self-hosted or EU analytics tool; static maps; keep self-hosted video and record it. |

## 6. Start now, in parallel with the build

These are AMPM's actions, so the provider is ready when its slice lands:
- WhatsApp Business verification;
- SMS DLT registration and templates;
- Razorpay KYC;
- an Expo account plus Apple and Google developer accounts;
- legal text from AMPM's counsel;
- real photographs and website copy.
