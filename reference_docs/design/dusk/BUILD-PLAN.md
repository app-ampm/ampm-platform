# Build plan

Eighteen steps. Each is one pull request, or a few small ones where the step says so, and each leaves the product working. Do them in order: 1 and 2 first, then 3 to 13 in any order you need, 14 to 16 whenever the website matters most, 17 only after an answer, 18 last.

| Step | What | Screens |
|---|---|---|
| [1](#step-1) | The look | every page |
| [2](#step-2) | Pictures instead of drawings | every page |
| [3](#step-3) | Getting in, and a client’s home | 13 |
| [4](#step-4) | Finding a hotel | 6 |
| [5](#step-5) | Asking, the proposal and the yes | 8 |
| [6](#step-6) | The family’s wedding | 22 |
| [7](#step-7) | Team: home, leads, clients and enquiries | 13 |
| [8](#step-8) | Team: hotels and rates | 6 |
| [9](#step-9) | Team: running a wedding | 12 |
| [10](#step-10) | Team: guests, rooms and travel | 11 |
| [11](#step-11) | Team: vendors and money | 12 |
| [12](#step-12) | Team: the wedding days | 10 |
| [13](#step-13) | Team: settings | 9 |
| [14](#step-14) | The website | 18 |
| [15](#step-15) | Guest RSVP | 18 |
| [16](#step-16) | The hotel form | 2 |
| [17](#step-17) | Contract, deposit and room list | 3 |
| [18](#step-18) | Taking the old look out | every page |

## Before you start

1. **`git pull`.** The patch was made on `main` at `481690fb`, 31 December 2026.
2. **Merging to `main` puts it on the test site** (`deploy.yml`). The live app and website change only when you publish a release or press Update on the Developer page. Do neither between step 1 and step 13, or customers see a product that is half changed.
3. **The switch `team_look` no longer changes the colour**, only the team's menu. Both menus are dark after step 1.
4. **AMPM's yes.** Dusk was chosen by Amardeep. If AMPM has to approve it, get that before step 1 reaches `main`.

## Rules for every step

1. Read `CLAUDE.md`, `.claude/rules/ui.md`, `.claude/rules/styling.md` and [DESIGN.md](DESIGN.md) first. Run `graphify query` before searching the code.
2. Work in a worktree on its own branch. The checkpoint pushes the main checkout after every turn, so don't build there. `screens/` is not in git, because the repository is public and nobody has checked the right to use the photographs. Link it into the worktree, and never commit it:
   `ln -s "$(git worktree list --porcelain | head -1 | cut -d' ' -f2-)/reference_docs/design/dusk/screens" reference_docs/design/dusk/screens`
3. Open the board's picture, then its HTML for exact sizes and words. **The HTML is a reference, not code to copy.** Build with `packages/ui`.
4. Change how a screen looks and how it's arranged. Don't change the API, the permission matrix, an address or what data a client gets, unless the step says so.
5. **Wire everything.** Every button, link, tab, filter and field on a finished screen does what it says with real data. If something on a board has no data or no endpoint, leave it out and list it in the pull request. Never a button that does nothing, never a number typed into the code.
6. Every name, price, date and count on a board is a sample. They come from the API. Keep the words that are in the code where a board says the same thing another way.
7. Every screen has its loading, empty, error and offline state, with the parts that exist (AGuide4).
8. Keep [RULES.md](RULES.md). Keep [OPEN-QUESTIONS.md](OPEN-QUESTIONS.md) open.
9. No bracket, no stand-in photograph and no sample name in anything that can reach a customer.
10. Look at the result at 390, 768 and 1440 beside the board, in a browser, signed in as a role that uses it. Then with the keyboard alone, and with text at 200%.
11. `pnpm check` is green, then `pnpm --filter mobile test:e2e` (or `web`) reads the pages with the accessibility checker, then `graphify update .`. Change a test when the design changed on purpose. Never loosen one to make it pass.
12. The pull request says what changed, what was left out and why, with pictures at 390 and 1440. It ends with the step's trailer.

A screen is done when it matches its board, every part of it works, its four states are there, RULES.md holds, and the checks pass.

To see real pages while you build: `pnpm --filter api db:seed` gives a sample wedding (Rhea and Aarav) with a client, and one account for each role. Switch on `weddings` and `team_look` in Settings, Rules.

---

<a id="step-1"></a>

## Step 1. The look

Apply [code/step-1-look.patch](code/step-1-look.patch). It was made and tested on `main` at `481690fb` (31 December 2026). It changes:

- the colours, corners, lines, focus ring and type sizes in `packages/tokens`, with the contrast check run on every pair;
- the typefaces on the phone apps, the portal and the website: Cormorant Garamond, Manrope, Tiro Devanagari Hindi;
- the shared parts marked ● in DESIGN.md, section 4;
- the team's light pages, which become dark (`useGroundAt()` in one place);
- `docs/design/dusk.md`, the two rules files, `CLAUDE.md` and `.graphifyignore`;
- the tests that check the old look.

If `git apply --3way` can't place a part because the code has moved on, read that part of the patch and make the same change by hand.

Then do what the patch doesn't:

- Write the decision: `python3 docs/tools/new_decision.py "Dusk replaces Festival Night" --area screens`. It relates to D-259, D-350 and D-352. Use `--status proposed` until AMPM has said yes.
- Write a second one: "One yes from the family is enough", `--area permissions`. It answers point 2 of Q5. In `docs/decisions.json`, move that point out of "open", then run the generators listed in `docs/README.md`.
- Take new pictures of a few pages and compare them with `code/after-step-1/`.

**What was tested.** On `main` with the patch, as it was an hour before `481690fb`: lint, types, formatting and the secret and price scans; all 8,893 tests of the tokens, the shared parts, the website and the app; and all 225 browser tests of the app, the website, the guest pages and the hotel form, with the accessibility checker. The API's code isn't touched. Its PDFs take their colours from the tokens, so they change a little, and its unit tests pass (all but one, which needs a folder the test machine's user can't write to). On `481690fb` itself: types, every test of the shared parts, and the tests of the pages that had changed. Not run: the API's tests against a database, the iPhone and Android builds, and real phones. Look at sign-in and one client page on both kinds of phone before the next app release.

**Done when:** Every page is dark, headings are in Cormorant Garamond, buttons are nearly square with capitals, and no text is hard to read. The old drawings are still there: step 2 takes them out. [`code/after-step-1/`](code/after-step-1) shows real pages of the app with this patch.

**Trailer:** `Monday: tokens progress Dusk colours, type and shared parts`

```text
Read reference_docs/design/dusk/START-HERE.md, DESIGN.md, RULES.md and BUILD-PLAN.md.
Look at screens/pictures/AGuide1.jpg, AGuide2.jpg, ADashboard.jpg, APortal.jpg and AmPortal.jpg,
and at code/after-step-1/.
Make a worktree on a branch called feat/dusk-look, from the latest origin/main. If the package
isn't in it yet, copy it there without screens/ and commit it first. Never commit screens/: link
it, as rule 2 of "Rules for every step" says. Then do step 1 of BUILD-PLAN.md and nothing else:
apply the patch with `git apply --3way`, run `pnpm install`, `pnpm tokens:build` and `pnpm check`,
do the rest of the step’s list, and show me /home, /portal and /sign-in at 390 and 1440.
Don’t start step 2.
```

<a id="step-2"></a>

## Step 2. Pictures instead of drawings

The drawings, arches, garlands and the moon go. Photographs and plain parts take their place.

- Add `PhotoHero` (DESIGN.md, sections 4 and 5) to `packages/ui`, with its fade, its story and its tests.
- `HotelPhoto` and the website's `hotel-photo.tsx` show the hotel's own photograph. Without one: a panel one step in, with the hotel's name in the display face. `PhotoPlaceholder`, `ArchImage` and `Artwork` become that panel, so the screens keep working, and lose their drawings.
- `Garland` becomes `Stepper` or `ProgressBar` with the same words for a screen reader ("3 of 7 done"). `FunctionArch` and `FunctionMark` become the function's name.
- The moon (`palace-moon.tsx`) becomes a number: "45 days to go", as on APortal.
- `InternalPanel` takes the `lock` icon.
- `StatusChip` stands on a photograph with a solid fill.
- Sign-in, the empty lists and the error pages lose their drawings.
- For the boards that need a photograph, a development build reads `screens/images/` through a folder that git ignores, called `stand-in-photos`. The test site and the live one show the plain panel.
- The logo, the app's icons and the opening animation stay. The logo is already gold on near-black.
- Delete the 31 drawings in `packages/ui/assets/art` once nothing reads them.

**Done when:** No drawing, arch, flower or moon is left in the app, the website or a story, and every list, page and form still says the same to a screen reader.

**Trailer:** `Monday: ui progress Dusk pictures in place of drawings`

```text
Read reference_docs/design/dusk/START-HERE.md, DESIGN.md, RULES.md and the rows of step 2
in SCREENS.md, then the rows of GAPS.md that name the same boards.
Do step 2: take out every drawing, arch, garland and the moon, and put PhotoHero, plain panels,
steppers and words in their place. Work part by part in packages/ui first, then where they are used.
Follow "Rules for every step" in BUILD-PLAN.md. Finish with `pnpm check`, then show me the gallery, /sign-in,
/portal and /hotels at 390 and 1440.
Don’t start step 3.
```

<a id="step-3"></a>

## Step 3. Getting in, and a client’s home

Sign-in stands beside a photograph at a desk and under it on a phone. A client gets a code on their mobile and by email. The team uses a password and the code app. A client's home changes with what they have: nothing yet, a demo, a plan, a plan that ended, a wedding (step 6).

**Boards:** ALogin, AActivate, AHelp, ADemo, APlans, APlan, AEnded, AStart, AHomeSub, ATeamLogin, AAuthenticator, AForgot, ANewPassword.

**Done when:** Somebody new gets from the first page to the demo on a phone without meeting a drawing or a grey box, and every way in that works today still works.

**Trailer:** `Monday: client-screens progress Dusk getting in and home`

```text
Read reference_docs/design/dusk/START-HERE.md, DESIGN.md, RULES.md and the rows of step 3
in SCREENS.md, then the rows of GAPS.md that name the same boards.
Do step 3: the sign-in pages for clients and the team, the demo home, the plan pages and the three
client homes before a wedding. Leave AHelp for step 14.
Follow "Rules for every step" in BUILD-PLAN.md. Finish with `pnpm check`, then show me /sign-in, /portal as a client
with a plan, with an ended plan and as a demo, at 390 and 1440.
Don’t start step 4.
```

<a id="step-4"></a>

## Step 4. Finding a hotel

The catalogue, the hotel's page and the side by side. Add `VenueScale` to `packages/ui`. Old rates are grey, say their day and never win a line.

**Boards:** ADests, ADest, AHotels, AHotel, ASaved, ACompare.

**Done when:** A family can tell from the hotel’s page whether their guests fit, what it costs and how old the rate is, without scrolling back.

**Trailer:** `Monday: client-screens progress Dusk hotels`

```text
Read reference_docs/design/dusk/START-HERE.md, DESIGN.md, RULES.md and the rows of step 4
in SCREENS.md, then the rows of GAPS.md that name the same boards.
Do step 4: places, the catalogue, the hotel’s page, saved hotels and the comparison. Build
VenueScale from lengthM and widthM. Leave out the six comparison lines in GAPS.md.
Follow "Rules for every step" in BUILD-PLAN.md. Finish with `pnpm check`, then show me /hotels,
one hotel and /hotels/compare at 390, 768 and 1440.
Don’t start step 5.
```

<a id="step-5"></a>

## Step 5. Asking, the proposal and the yes

One page to ask, five steps to follow it, a proposal with `PriceBar`, and a page of its own before a yes. After the yes, the booking's steps come from the API's milestones: add `BookingSteps`.

Open question 1 stays open here: no amounts, and no word on whom they pay.

**Boards:** AAsk, AEnquiries, AProposal, AAccept, AChanges, AOldVersion, ABooking, ABooked.

**Done when:** A yes can’t happen in one tap, the family sees what is next and whose it is, and nothing on the page answers open question 1.

**Trailer:** `Monday: consultancy progress Dusk enquiries, proposal and booking steps`

```text
Read reference_docs/design/dusk/START-HERE.md, DESIGN.md, RULES.md and the rows of step 5
in SCREENS.md, then the rows of GAPS.md that name the same boards.
Do step 5: asking about dates, the enquiries, the proposal with its earlier versions and changes,
the page before a yes, and the booking’s steps after it. Read OPEN-QUESTIONS.md first and keep
question 1 open.
Follow "Rules for every step" in BUILD-PLAN.md. Finish with `pnpm check`, then show me /portal/requests, one enquiry
before and after a yes, and a proposal at 390 and 1440.
Don’t start step 6.
```

<a id="step-6"></a>

## Step 6. The family’s wedding

The largest client step. Do it in three pull requests if it grows: home, functions and approvals; vendors, designs, menus, invitations and money; guests, requests, files, messages and after the wedding.

Add `BudgetRooms` with its table. The plan of the venue waits (GAPS.md): show the functions by day.

**Boards:** APortal, AWedAbout, AFunctions, AFunction, AApprovals, ADesigns, AVendors2, AVendorOffer, AMenu, AInvites, ABudget, ABudgetLine, APayment, AGuestList, AHousehold, ARequests, ARequest, AFiles, AMessages, AAlerts, AFeedback, AWedClosed.

**Done when:** On a phone, a family finds what needs their yes in one tap, sees what they approved and paid, and reads who is coming. Nobody in the family can see a cost, an allergy or an ID paper.

**Trailer:** `Monday: client-screens progress Dusk the family’s wedding`

```text
Read reference_docs/design/dusk/START-HERE.md, DESIGN.md, RULES.md and the rows of step 6
in SCREENS.md, then the rows of GAPS.md that name the same boards.
Do step 6: every page of the family’s wedding. Start with the home, functions and approvals, and
stop there for me to look before you go on to the rest.
Follow "Rules for every step" in BUILD-PLAN.md. Finish with `pnpm check`, then show me /portal, /portal/wedding,
/portal/approvals and /portal/wedding/budget as Rhea, the sample client, at 390 and 1440.
Don’t start step 7.
```

<a id="step-7"></a>

## Step 7. Team: home, leads, clients and enquiries

Home opens with the ivory card: the one thing that has waited longest. Lists stand on the page without a card round them. Keep the app's two-step menu.

**Boards:** ADashboard, ACalendar, AInbox, AConsole, ALeads, ALead, AClients, AClient, AClientPlan, AAgreement, ARequestQueue, ARequestTeam, AProposalEdit.

**Done when:** The first thing on `/home` is what somebody has to do now, and each lead shows its next step.

**Trailer:** `Monday: team-screens progress Dusk home, leads and enquiries`

```text
Read reference_docs/design/dusk/START-HERE.md, DESIGN.md, RULES.md and the rows of step 7
in SCREENS.md, then the rows of GAPS.md that name the same boards.
Do step 7: the team’s home, calendar, notifications, chats, leads, clients, enquiries and the
proposal editor.
Follow "Rules for every step" in BUILD-PLAN.md. Finish with `pnpm check`, then show me /home, /leads, one lead,
/enquiries and /chat at 390, 768 and 1440.
Don’t start step 8.
```

<a id="step-8"></a>

## Step 8. Team: hotels and rates

**Boards:** AHotelsTeam, AHotelEdit, ARateCard, AChecks, AImport, APlacesTeam.

**Done when:** A rate’s age is plain in the list, on the hotel and in the queue, and our cost is only ever behind the lock.

**Trailer:** `Monday: hotels progress Dusk the team’s hotels`

```text
Read reference_docs/design/dusk/START-HERE.md, DESIGN.md, RULES.md and the rows of step 8
in SCREENS.md, then the rows of GAPS.md that name the same boards.
Do step 8: the hotels list, one hotel with all its tabs, its rates, the rates to check, the
import and the places.
Follow "Rules for every step" in BUILD-PLAN.md. Finish with `pnpm check`, then show me /hotels-admin, one hotel’s profile and
rates, and /hotels-admin/verifications at 390 and 1440.
Don’t start step 9.
```

<a id="step-9"></a>

## Step 9. Team: running a wedding

Keep the list of a wedding's pages at the left (`wedding-page-list.tsx`), with only what a role may open.

**Boards:** AWedList, AWedNew, AWedding, AWedPeople, AFuncsTeam, AFuncTeam, AMenuTeam, ADesignTeam, AReqTeam, AApprTeam, AFilesTeam, AClosing.

**Done when:** Every page of a wedding names the wedding at the top, and the way to another wedding is one press.

**Trailer:** `Monday: projects progress Dusk the wedding’s pages`

```text
Read reference_docs/design/dusk/START-HERE.md, DESIGN.md, RULES.md and the rows of step 9
in SCREENS.md, then the rows of GAPS.md that name the same boards.
Do step 9: the weddings list, starting one, its overview, people, functions, menus, designs,
requests, approvals, files and closing.
Follow "Rules for every step" in BUILD-PLAN.md. Finish with `pnpm check`, then show me /weddings, one wedding, its
functions and its approvals at 390, 768 and 1440.
Don’t start step 10.
```

<a id="step-10"></a>

## Step 10. Team: guests, rooms and travel

**Boards:** AGuests, AAnswers, AHouseTeam, AGuestImport, ASendInvites, ALinks, ACalls, AGuestHelp, ARooming, ATravel, ACheckIn.

**Done when:** Every drag has a tap that does the same, and allergies, needs and papers show only to the roles that may see them.

**Trailer:** `Monday: guests progress Dusk guests, rooms and travel`

```text
Read reference_docs/design/dusk/START-HERE.md, DESIGN.md, RULES.md and the rows of step 10
in SCREENS.md, then the rows of GAPS.md that name the same boards.
Do step 10: the guest list, answers, one household, import, invitations, links, calls, help, rooms,
travel and check-in.
Follow "Rules for every step" in BUILD-PLAN.md. Finish with `pnpm check`, then show me /guests, /guests/headcount,
/guests/rooms and /guests/travel at 390, 768 and 1440, as the RSVP role and as Hospitality.
Don’t start step 11.
```

<a id="step-11"></a>

## Step 11. Team: vendors and money

`BudgetRooms` from step 6 serves here too, with the team's cost, spent and margin columns behind the lock in the table.

**Boards:** AVendorList, AVendorEdit, AVendors, AOfferEdit, AContracts, AFinance, ALineTeam, AInvoices, AFinal, ALedger, ADue, AReports.

**Done when:** A person without the right to see margin sees no locked box, no empty column and no hint of one.

**Trailer:** `Monday: budget progress Dusk vendors and money`

```text
Read reference_docs/design/dusk/START-HERE.md, DESIGN.md, RULES.md and the rows of step 11
in SCREENS.md, then the rows of GAPS.md that name the same boards.
Do step 11: vendors, their proposals and contracts, a wedding’s budget and payments, the ledger,
what is due and the reports.
Follow "Rules for every step" in BUILD-PLAN.md. Finish with `pnpm check`, then show me /vendors, a wedding’s vendors and
budget, and /finance at 390 and 1440, as Finance and as Creative.
Don’t start step 12.
```

<a id="step-12"></a>

## Step 12. Team: the wedding days

Built for a phone in one hand, in the sun, without a signal. Buttons are 56 tall or more.

**Boards:** ATasks, ATaskOne, AReady, AProduction, ARoster, ALive, ADoorCheck, AProblems, ALostFound, AmOffline.

**Done when:** With the network off, a member of the team can still read the day, check a home in and report an incident, and it is sent when the signal is back.

**Trailer:** `Monday: run-of-show progress Dusk the wedding days`

```text
Read reference_docs/design/dusk/START-HERE.md, DESIGN.md, RULES.md and the rows of step 12
in SCREENS.md, then the rows of GAPS.md that name the same boards.
Do step 12: tasks, the running order, the checks, artists and stage, the roster, the day itself, the
door, incidents, lost and found, and the pages without a signal.
Follow "Rules for every step" in BUILD-PLAN.md. Finish with `pnpm check`, then show me a wedding’s /today, /check-in
and /incidents at 390, online and offline.
Don’t start step 13.
```

<a id="step-13"></a>

## Step 13. Team: settings

**Boards:** ASettings, APeople, ARole, APlansAdm, ALists, AMessages2, ARules, AHistory, AmMore.

**Done when:** Every rule shows its value and who may change it, read from the API.

**Trailer:** `Monday: team-screens progress Dusk settings`

```text
Read reference_docs/design/dusk/START-HERE.md, DESIGN.md, RULES.md and the rows of step 13
in SCREENS.md, then the rows of GAPS.md that name the same boards.
Do step 13: settings, people, roles, plans, lists, message texts, rules, history and the phone’s
More page. Then restyle the pages under Settings that have no board (GAPS.md).
Follow "Rules for every step" in BUILD-PLAN.md. Finish with `pnpm check`, then show me /admin/roles,
/admin/configuration and /admin/audit at 390 and 1440.
Don’t start step 14.
```

<a id="step-14"></a>

## Step 14. The website

The pages of the site, on the same address where they exist and with a permanent redirect where one moves (`/services` to `/expertise`). The style guide's page AGuide5 has the details: fonts, the hero's image, the check before a page goes live.

- `/our-work` and `/insights` are built and kept out of the menu and out of search until real ones exist.
- Hide any line whose fact is still missing (OPEN-QUESTIONS.md). A build must fail if a page would show a square bracket.
- A production build must fail if it would ship a stand-in photograph. Until AMPM's own photographs are in, the pages that need one show the plain dark ground.
- The enquiry form keeps its fields, consent line, bot check and analytics events.

**Boards:** Main, AsAbout, AsHotelConsultancy, AsExpertise, AsDestinations, AsDest, AsWork, AsCase, AsVerse, AsHow, AsAccess, AsInsights, AsArticle, AsContact, AsThanks, AsLegal, AsLost, AwMenu.

**Done when:** Lighthouse gives 95 or more for accessibility on every page, old addresses arrive, the enquiry form still reaches Leads, and no bracket or stand-in photograph can go live.

**Trailer:** `Monday: website progress Dusk the public website`

```text
Read reference_docs/design/dusk/START-HERE.md, DESIGN.md, RULES.md and the rows of step 14
in SCREENS.md, then the rows of GAPS.md that name the same boards.
Do step 14: the header, footer and phone menu first, then the homepage and Contact, and stop for me
to look. Then the other pages, and the help page for signing in.
Follow "Rules for every step" in BUILD-PLAN.md. Finish with `pnpm check`, then show me /, /contact, /destinations
and one destination at 390, 1024 and 1440.
Don’t start step 15.
```

<a id="step-15"></a>

## Step 15. Guest RSVP

Every invitation already sent keeps working. The Hindi words stay as they are in the code.

**Boards:** ARsvp1, ARsvpConfirm, ARsvp2, ARsvpAdd, ARsvpMeals, ARsvpTravel, ARsvpReview, ARsvp3, ARsvpId, ARsvpHelp, ARsvpSent, ARsvpWho, ARsvpCode, ARsvpNotUs, ARsvpHeld, ARsvpGone, ARsvpNewLink, ARsvpHindi.

**Done when:** A guest on a slow phone answers for a family of four in under three minutes, in English and in Hindi, and a guest who had begun an answer before the change finds it again.

**Trailer:** `Monday: rsvp progress Dusk the guest pages`

```text
Read reference_docs/design/dusk/START-HERE.md, DESIGN.md, RULES.md and the rows of step 15
in SCREENS.md, then the rows of GAPS.md that name the same boards.
Do step 15: every guest page, in English and in Hindi. Don’t change an address, a link’s format, a
kept answer’s format or a word of the Hindi.
Follow "Rules for every step" in BUILD-PLAN.md. Finish with `pnpm check`, then run the Playwright tests of
the guest pages, and show me every page at 390 in both languages, and three at 1440.
Don’t start step 16.
```

<a id="step-16"></a>

## Step 16. The hotel form

**Boards:** AHotelForm, AHotelVenue.

**Done when:** A hotel that had begun its form finds everything it typed, and the Playwright tests pass with no change to what they check.

**Trailer:** `Monday: hotels progress Dusk the hotel form`

```text
Read reference_docs/design/dusk/START-HERE.md, DESIGN.md, RULES.md and the rows of step 16
in SCREENS.md, then the rows of GAPS.md that name the same boards.
Do step 16: the hotel form’s first page, overview, sections, review and status. The two boards show
the overview and one section; the rest take the same parts.
Follow "Rules for every step" in BUILD-PLAN.md. Finish with `pnpm check`, then run `pnpm --filter web test:e2e`, and show
me the overview and the venues section at 390 and 1440.
Don’t start step 17.
```

<a id="step-17"></a>

## Step 17. Contract, deposit and room list

**Don't start this step until Amardeep has answered open question 1.** It needs new work in the API, so it begins with a plan, not with a screen.

**Boards:** AContract, ADeposit, ARoomList.

**Done when:** The answer to question 1 is a decision record, and the pages say exactly what it says.

**Trailer:** `Monday: consultancy progress Dusk contract and deposit`

```text
Read reference_docs/design/dusk/OPEN-QUESTIONS.md. The answer to question 1 is: [the hotel, or AMPM].
Write it as a decision first. Then give me a plan for step 17, contract first as docs/CONTRIBUTING.md
says: the schemas, the permission rows, the tables, the endpoints and the screens for reading the
contract, the deposit and the room list of a client who only books a hotel. Don’t build before I
say yes to the plan.
```

<a id="step-18"></a>

## Step 18. Taking the old look out

What the steps before left for safety goes now:

- the scope `on-day`, the ground "day", `last-ground`, and every branch that asks for them;
- the `function-*` tokens and the four function scopes and card tones;
- the card tones `paper` and `gold`: their uses become no tone and `ivory`;
- the button variants nobody uses, `bg-highlight-deep` where it only served the old chips, `font-quote`;
- the empty shells of `Artwork`, `ArchImage`, `Garland`, `FunctionArch`, `FunctionMark`, `PhotoPlaceholder`;
- `docs/design/festival-night.md`: move its sections 7 and 8 and "The team's Home" into `docs/design/behaviour.md`, in the words of Dusk, then put the file in `docs/design/archive/`;
- the PDFs the API makes: headings in Cormorant Garamond (`apps/api/src/pdf/pdf-fonts.ts`), Hindi in Tiro Devanagari Hindi. Their colours already come from the tokens, since step 1.
- emails, if they carry the old colours, and the shops' screenshots.

**Done when:** Searching the code for "peacock", "midnight", "paper", "festival", "Rozha" and "Gilda" finds nothing but the archive and the decision records.

**Trailer:** `Monday: ui done Dusk, the old look is out`

```text
Read reference_docs/design/dusk/START-HERE.md, DESIGN.md, RULES.md and the rows of step 18
in SCREENS.md, then the rows of GAPS.md that name the same boards.
Do step 18: take out everything the old look left behind, in small commits, with no change to how
any page looks.
Follow "Rules for every step" in BUILD-PLAN.md. Finish with `pnpm check`, then show me the same ten pages at 390 and
1440 before and after.
```
