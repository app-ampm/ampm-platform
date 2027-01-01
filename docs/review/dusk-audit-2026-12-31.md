# Dusk: audit of the design package against the code

31 December 2026, against `main` at `481690fb`. The package is `dusk` (START-HERE, DESIGN, RULES, BUILD-PLAN, SCREENS, GAPS, OPEN-QUESTIONS, 329 boards). Nothing was built. This file holds only what the package's own GAPS.md and OPEN-QUESTIONS.md do **not** say. `S/` is `packages/core/src/schemas`, `F/` is `apps/mobile/src/features`, `W/` is `apps/web/src`.

**How it was made.** The words of every board were compared with the screens, the schemas and the endpoints. Points marked ✔ were read a second time in the code. Most phone boards were compared by their words only, and the app was not run beside the boards.

## 1. The package itself

- ✔ All 658 links in SCREENS.md open, and all 278 source files it names exist.
- ✔ `step-1-look.patch` applies to `481690fb` without a conflict: 168 files. Tokens, contrast, types, lint, all 1,090 tests of the shared parts, the website's tests and the app's 6,960 pass. Not run: the browser tests, the API's tests, the phone builds.
- ✔ One test fails with it: `apps/mobile/scripts/start-file.test.mjs`. The portal's first file is 815,289 bytes and may be 815,000; without the patch it is 814,819. Make the first file lighter in step 1. Don't raise the limit.
- ✔ BUILD-PLAN says merging to `main` puts the work on a test site. There is none: `deploy.yml` runs its staging deploy as a dry run until a host is set.
- ✔ Pull requests #404 to #408 are on `main` and not live. Once step 1 is on `main`, they can only go live together with a half-changed look.
- After step 1 alone, the old blue and pink drawings stand on the new black (`code/after-step-1/client-home.jpg`). Steps 1 and 2 belong together.
- The guide boards (AGuide1, AGuide3) still name Rozha One for Hindi and "Peacock Night, today". DESIGN.md wins: Tiro Devanagari Hindi.

## 2. Pictures

| Picture | Where it comes from today | Replaced by |
|---|---|---|
| ✔ Hotel, its rooms and venues | Uploaded, with its rights | The team, on the hotel's Photos tab |
| Vendor's work, designs, invitations | Uploaded | The team |
| ✔ Place (Udaipur, Jaipur) | Nowhere. `destinations.hero_media_id` is in the database, unused; the upload takes hotels only here (`media.service.ts:72`) | Needs building |
| ✔ Wedding's opening, client and team | Nowhere: `primaryHotel` is an id and a name (`S/client-weddings.ts:36`) | Needs building |
| Function | Nowhere | Use a design's or the venue's picture, or none |
| Website openings and bands, sign-in, guest pages | Drawings in the code | Needs building, or a developer each time |
| Pictures of the app on the website | Boards made of sample names | Take them again from the finished app |

- ✔ Copies are kept at 1600, 800 and 400 on the longest edge (`photo-copies.ts:11`). DESIGN.md asks for 2880 wide. A larger copy is needed for full-width openings.
- ✔ The upload refuses more than 25 megapixels or 25 MB. Many new cameras make larger files; the photographer has to know.
- ✔ The website shows a hotel in the 400 copy. Dusk's larger cards need the 1600 one.
- ✔ The 47 real hotel photos on file: none reaches 2880, five reach 1600, 35 are under 1200.

## 3. Would do harm if copied

1. ✔ **Consent (AsContact).** The board's tick says AMPM may contact me about this enquiry. The form's stored field is `consentMarketing`, asked as "Send me occasional news from AMPM" (`W/components/contact/enquiry-copy.ts:30`). Wiring one to the other records a yes to marketing nobody gave.
2. ✔ **Paying for a plan (APlans).** No step for the wedding's details, and the API refuses the payment without it (`portal.service.ts`). This was a real fault on the phones on 23 December.
3. ✔ **AMPM's contract rate (ARateCard).** Drawn in the ordinary table; SCREENS.md and the code keep it in the dashed panel only. ARooming shows a rate too, which has its own permission (`rooms/room-keys.ts:5`).
4. ✔ **"One yes is enough"** is fixed text on eight boards. AMPM can ask for two, for each kind of record (`requiredDecisions`, `S/approvals.ts`). Write it from the setting.
5. ✔ **The deposit and whom it goes to** stand on AAccept and AProposal too. Open question 1 names four other boards.
6. **ACheckIn "ID seen / needed"** would show the hotel desk what it may not see.
7. **AGuestHelp** promises that health is only for the people who look after guests. There is no such kind, and everybody who reads help reads it.
8. **AsHow** types the plan's price. It comes from the API.
9. ✔ **How long guests' papers are kept.** OPEN-QUESTIONS says the guest page reads the numbers from the configuration. They are words of a versioned notice (`S/rsvp-notice.ts`), and the configuration can't go over them. Leave them.
10. **AWedAbout "Call Ritu first: [phone]"** against ✔ `S/client-weddings.ts`: names and what they do, never how to reach them.

## 4. Works today and has no place on the boards

Keep every one of these and give it the new look.

- **Client:** the wedding-details step; visits, service agreement, withdrawing and the timeline of an enquiry; a wedding being set up; an expired proposal; "help me choose" without a hotel; a request's kind (the API asks for it); relatives with their phones; switches for each channel of a notice; sorting hotels.
- **Team, office:** the enquiry's Booking tab; the checks before a proposal is sent, and who sees each line; pausing a client; follow-up stage, merging and bulk assigning of leads; seasons, copying and booking terms of a rate card; switches for active, demo and website; draft, publish and retire of a plan; seven of the fourteen pages of Settings; on hold, late items, phone clashes and large changes of a wedding; confirming or cancelling a function; archiving.
- **Team, money and days:** preparing, approving and sending back the final account; going live, over, and taking it back, for each function; "They're here" and departures; "I'm on it" and calling a senior on an incident; one press for each guest at the door; who is missing; the budget by function; the contract with the client; confirming rooms; asking many guests at once.
- **Website, guests, hotel form:** the demo in the header and the closing band, and its code step; region filter; showcase hotels; bot checks on the guest pages; "Not invited to this one"; the hotel form's note, helpers, own details, check and send, and half of a venue's fields.

## 5. Drawn, with no data

Leave out unless AMPM wants the API work.

- **Client:** descriptions and seasons on place tiles; venue counts and total found on hotel cards; Jain counts; sent and opened on invitations; what changed on a budget line; receipt as a PDF; papers after a yes; last words in the list of requests.
- **Team:** progress and hotel in the list of weddings; who looks after a client, last seen and standing; paid amounts by category (families pay by milestone, so `BudgetRooms` can't fill with "paid"); the wedding, step or vendor beside a payment; each household's state when invitations go out; answered on a guest link; parts of a planning fee; search in the history; who checked a rate and with whom; steps of the lead funnel; "Remind" on contracts and invoices.
- **Website:** Service and Budget on the enquiry; nearest airport and "works well for" on places; choosing a time for a consultation; a drawn venue plan on three more pages; case-study band and article teasers on the homepage while those pages are hidden.
- **Days:** a browser keeps nothing offline, by decision (D-412). "Your guest list is on your phone" is true in the app only.

## 6. Menus

GAPS.md settles the team's menu: keep the app's. For the client it says nothing.

- Before a wedding the boards have Hotels, Saved, Enquiries, Messages. The app has Home, Hotels, Enquiries, Wedding, More.
- With a wedding, at a desk, the boards have Messages where the app has Requests. The phone is the same.
- No board shows an unread count, and the client's More page has no board.

Until AMPM says otherwise: keep the app's menu and its counts.

## 7. How ready each step is

| Step | |
|---|---|
| 1, 2 | Ready. Build them together |
| 3 to 6 | Ready with lines left out. The enquiry before a yes needs a design of its own |
| 7 | Ready with lines left out; the client list and some figures of Home need API work |
| 8, 9, 10, 12, 13 | Ready with lines left out |
| 11 | The budget drawing and the ledger need API work, or a simpler form |
| 14 | Ready with lines left out. Places need photographs |
| 15, 16 | Ready with lines left out. Keep every field and check of today |
| 17 | Waits for open question 1 |
