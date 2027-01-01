# What the boards show and the code doesn't have

Checked against `main` at `481690fb` (31 December 2026). When you meet another one, leave the line out of the screen, add it to the table in the pull request, and don't change the API without asking.

## Drawn, no data yet

| Board | What's missing | What to do |
|---|---|---|
| ACompare | Six lines: how many venues seat everyone, how many guests can sleep there, distance from the airport, separate veg kitchen, alcohol, event space. `hotelCompareItem` has the rates, one capacity and the number of rooms | Leave the six out in step 4. The hotel page's own response has the facts, so adding them to the comparison is a small API change of its own: propose it, don't slip it in |
| APortal, AWedding, Main | The plan of the hotel as a drawing. The API keeps a floor plan as a file, not as lines | Step 6 shows the functions as a list by day. `VenuePlan` waits for a drawing of one real hotel |
| AHotel | "Venues to scale" needs `lengthM` and `widthM` on every venue | The API has both and either can be empty. Draw a venue that has them. Show name and numbers for one that doesn't |
| AEnquiries | "Nights that would also work" as days in a calendar | The API has the dates and `datesFlexible`, yes or no. Show the nights asked for, and the words "Your dates can move" |
| AContract, ADeposit | A page for the contract and one for the deposit | Open question 1 |
| ARoomList | Naming who sleeps where when a client books only a hotel | The step exists (`rooming_list_due`), the form doesn't. Step 17 |
| ACheckIn | "Welcome bag given" | No field. Leave it out |
| AsWork, AsCase, AsInsights, AsArticle | Case studies and articles | There is no place in the API for either. Step 14 builds them from files in the repository, and keeps them out of the menu until real ones exist |

## In the code, newer than the boards

These came in on 31 December 2026, after the screens were drawn. A phone also keeps its own layout now, and stands upright, however wide its window is. Keep every one of them and give it the new look.

| What | Where |
|---|---|
| Find a chat by the client's name | The team's inbox |
| Show only what isn't seen yet, or one kind of notice | What's new |
| "Update AMPM", for an app that is too old | Every page (the error state) |
| Pull down to read again | Every page that scrolls |
| A welcome card for a new colleague, once | The team's Home. Its first task takes the gold button while it stands there |
| "Skip to the page", for the keyboard | The first stop of the Tab key |
| Long lists that draw only the rows near the window (`LongRows`) | Guests, leads, every `DataTable` |

## Pages with no board

Every route works today and must still work. Take the nearest board's arrangement and the same parts.

| Route | Follow |
|---|---|
| `/account` at a desk | ASettings for the frame, APlan for the facts |
| `/demo`, `/activate` for a demo code | ALogin |
| `/leads/saved-hotels` | AClients |
| `/help` | ARules for the frame, one group for each part of the menu |
| `/enquiries/[id]/preview`, `/hotels-admin/[hotelId]/preview`, `/vendors/[vendorId]/preview` | The client's own page (AProposal, AHotel, AVendorOffer), with the team's line over it |
| `/hotels-admin/requests`, `/hotels-admin/requests/[requestId]` | AChecks, then ARequestTeam |
| `/hotels-admin/new`, `/hotels-admin/[hotelId]/details`, `/edit`, `/documents`, `/references` | AHotelEdit: one board stands for every tab |
| `/vendors/[vendorId]/edit`, `/photos` | AVendorEdit |
| `/weddings/[projectId]/hotels` | AFuncsTeam |
| `/weddings/[projectId]/contracts/[contractId]` | AContracts, then AOfferEdit |
| `/weddings/[projectId]/invitations/…` | ASendInvites |
| `/guests/[projectId]/[householdId]/edit` | AHouseTeam |
| `/finance/books` | AReports |
| `/admin/documents`, `/admin/notifications`, `/admin/guest-data`, `/admin/hotel-contributors`, `/admin/hotel-retention` | AHistory |
| `/admin/legal` | AMessages2 |
| `/admin/developer` | ARules |
| Website: `/refunds` | AsLegal |
| Hotel form: the first page, `/review`, `/status` | AHotelForm, then AHotelVenue |
| `/gallery` | None. It shows the parts as they are |

## Drawn once for two things

- **ATasks** is both `/tasks` and a wedding's `/run-of-show`.
- **AFinance** is a wedding's budget. **ALedger** is the whole company's payments.
- **AWedding** shows a row of tabs. The app has a list of the wedding's pages at the left, grouped, with only the ones a role may open. Keep the app's list: it does more. Match its look.
- **ADashboard** shows a full menu with names. The app's team menu has two steps, icons with names and a list beside them. Keep the app's.
