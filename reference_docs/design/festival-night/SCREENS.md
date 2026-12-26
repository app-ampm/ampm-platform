# Screen map

All 182 boards, each with the route and the file it belongs to. 97 boards belong to screens that are in the code today; 82 wait for a module that has no API yet; 3 are the style guide. File paths were checked against `origin/main` at `a9846c3e` (21 December 2026).

- **Picture**: open it to see the screen. **html**: open it to read exact sizes, colours and words.
- **Step** is the step of [BUILD-PLAN.md](BUILD-PLAN.md) that builds it. **Card** is the key on the monday board (`docs/tools/monday_board_map.json`).
- Paths under `features/` are in `apps/mobile/src/`; paths marked *web* are in `apps/web/src/`.

## Client app and client portal: in the code today

One Expo route draws both: the `App-` board is the phone, the `Portal-` board is the browser from 768 up.

| Boards | Wireframe | Route | File | Step | Note |
|---|---|---|---|---|---|
| [App-SignIn](screens/pictures/App-SignIn.jpg) ([html](screens/html/App-SignIn.html))<br>[Portal-SignIn](screens/pictures/Portal-SignIn.jpg) ([html](screens/html/Portal-SignIn.html)) | AUTH-06 | /sign-in | `features/auth/ampm-sign-in-screen.tsx`<br>`features/auth/sign-in-screen.tsx`<br>`features/auth/client-sign-in-card.tsx` | 4 |  |
| [App-Demo](screens/pictures/App-Demo.jpg) ([html](screens/html/App-Demo.html))<br>[Portal-Demo](screens/pictures/Portal-Demo.jpg) ([html](screens/html/Portal-Demo.html)) | DM-01 | /portal (demo account) | `features/demo/demo-home.tsx` | 4 | Phase 2, 1i adds the sample wedding's card, `features/demo/sample-wedding-card.tsx` |
| [App-Activate](screens/pictures/App-Activate.jpg) ([html](screens/html/App-Activate.html))<br>[Portal-Activate](screens/pictures/Portal-Activate.jpg) ([html](screens/html/Portal-Activate.html)) | CP-11 | /portal (no plan yet) | `features/portal/activation-view.tsx` | 4 |  |
| [App-FindVenue](screens/pictures/App-FindVenue.jpg) ([html](screens/html/App-FindVenue.html))<br>[Portal-Start](screens/pictures/Portal-Start.jpg) ([html](screens/html/Portal-Start.html)) | CP-01 | /portal | `features/portal/subscriber-home.tsx` | 4 |  |
| [Portal-Places](screens/pictures/Portal-Places.jpg) ([html](screens/html/Portal-Places.html)) | CP-02 | /hotels/destinations | `features/hotels/hotel-destinations-screen.tsx` | 4 | No phone board: stack the same cards in one column |
| [App-Place](screens/pictures/App-Place.jpg) ([html](screens/html/App-Place.html))<br>[Portal-Place](screens/pictures/Portal-Place.jpg) ([html](screens/html/Portal-Place.html)) | CP-03 | /hotels/destinations/[id] | `features/hotels/destination-hotels-screen.tsx` | 4 |  |
| [App-Search](screens/pictures/App-Search.jpg) ([html](screens/html/App-Search.html))<br>[Portal-Search](screens/pictures/Portal-Search.jpg) ([html](screens/html/Portal-Search.html)) | CP-04 | /hotels | `features/hotels/hotels-screen.tsx`<br>`features/hotels/hotel-card.tsx` | 4 |  |
| [App-Hotel](screens/pictures/App-Hotel.jpg) ([html](screens/html/App-Hotel.html))<br>[Portal-Hotel](screens/pictures/Portal-Hotel.jpg) ([html](screens/html/Portal-Hotel.html)) | CP-05 | /hotels/[id] | `features/hotels/hotel-detail-screen.tsx` | 4 |  |
| [App-Compare](screens/pictures/App-Compare.jpg) ([html](screens/html/App-Compare.html))<br>[Portal-Compare](screens/pictures/Portal-Compare.jpg) ([html](screens/html/Portal-Compare.html)) | CP-06 | /hotels/compare, /hotels/saved | `features/hotels/compare-screen.tsx`<br>`features/hotels/saved-hotels-screen.tsx` | 4 |  |
| [App-AskHotel](screens/pictures/App-AskHotel.jpg) ([html](screens/html/App-AskHotel.html))<br>[Portal-Ask](screens/pictures/Portal-Ask.jpg) ([html](screens/html/Portal-Ask.html)) | CP-07 | /portal/requests/new | `features/consultancy/assistance-request-screen.tsx` | 5 | Steps become one page, filled in from the search |
| [Portal-Enquiries](screens/pictures/Portal-Enquiries.jpg) ([html](screens/html/Portal-Enquiries.html)) | CP-08 | /portal/requests | `features/consultancy/requests-list-screen.tsx` | 5 | No phone board: use the list from App-Requests |
| [App-Enquiry](screens/pictures/App-Enquiry.jpg) ([html](screens/html/App-Enquiry.html))<br>[Portal-Enquiry](screens/pictures/Portal-Enquiry.jpg) ([html](screens/html/Portal-Enquiry.html)) | CP-09, CP-10 | /portal/requests/[id], /portal/proposals/[id] | `features/consultancy/request-detail-screen.tsx`<br>`features/consultancy/proposal-screen.tsx` | 5 |  |
| [App-Accept](screens/pictures/App-Accept.jpg) ([html](screens/html/App-Accept.html))<br>[Portal-Accept](screens/pictures/Portal-Accept.jpg) ([html](screens/html/Portal-Accept.html)) | CP-10 | /portal/proposals/[id] | `features/consultancy/proposal-decision-confirm.tsx` | 5 | The confirm becomes a full page before yes |
| [App-Ended](screens/pictures/App-Ended.jpg) ([html](screens/html/App-Ended.html))<br>[Portal-Ended](screens/pictures/Portal-Ended.jpg) ([html](screens/html/Portal-Ended.html)) | CP-11 | /portal (plan ended) | `features/portal/plan-notice.tsx`<br>`features/portal/home-plan-notice.tsx` | 4 |  |
| [App-WeddingLocked](screens/pictures/App-WeddingLocked.jpg) ([html](screens/html/App-WeddingLocked.html)) | CP-01 | /portal/wedding | `features/portal/locked-wedding.tsx` | 4 |  |
| [App-Chat](screens/pictures/App-Chat.jpg) ([html](screens/html/App-Chat.html))<br>[Portal-Chat](screens/pictures/Portal-Chat.jpg) ([html](screens/html/Portal-Chat.html)) | CP-42 | /portal/chat/[id] | `features/chat/chat-thread-screen.tsx` | 5 |  |
| [App-Notifications](screens/pictures/App-Notifications.jpg) ([html](screens/html/App-Notifications.html)) | CP-39 | /account/notifications | `features/notifications/notifications-screen.tsx` | 5 | No browser board: same list on one paper card |
| [App-More](screens/pictures/App-More.jpg) ([html](screens/html/App-More.html))<br>[Portal-Account](screens/pictures/Portal-Account.jpg) ([html](screens/html/Portal-Account.html)) | CP-39 | /account | `features/account/account-screen.tsx` | 5 |  |

## Client app and client portal: waits for the wedding module

No API and no route yet, but where a note says so. Build these from the boards when the module's sprint comes, not now.

| Boards | Wireframe | Card | Note |
|---|---|---|---|
| [Main](screens/pictures/Main.jpg) ([html](screens/html/Main.html))<br>[Portal-Home](screens/pictures/Portal-Home.jpg) ([html](screens/html/Portal-Home.html)) | CP-20 | `projects` | Built in Phase 2, 1h: /portal, `features/portal/wedding-home.tsx`. The number of days, the proposal that waits, the functions and the team; decisions, money and guests join with their slices |
| [App-Programme](screens/pictures/App-Programme.jpg) ([html](screens/html/App-Programme.html))<br>[Portal-Wedding](screens/pictures/Portal-Wedding.jpg) ([html](screens/html/Portal-Wedding.html)) | CP-21, CP-22 | `projects` | Built in Phase 2, 1h and 1i: CP-22 at /portal/wedding, `features/own-weddings/family-programme.tsx`; CP-21 at /portal/wedding/about, `features/own-weddings/about-wedding.tsx` |
| [App-Function](screens/pictures/App-Function.jpg) ([html](screens/html/App-Function.html))<br>[Portal-Function](screens/pictures/Portal-Function.jpg) ([html](screens/html/Portal-Function.html)) | CP-23 | `projects` | Built in Phase 2, 1i: /portal/wedding/functions/[functionId], `features/own-weddings/family-function-screen.tsx` |
| [App-Documents](screens/pictures/App-Documents.jpg) ([html](screens/html/App-Documents.html))<br>[Portal-Files](screens/pictures/Portal-Files.jpg) ([html](screens/html/Portal-Files.html)) | CP-38 | `projects` |Built in Phase 2, 5d: the Files tab, /portal/wedding/files, `features/family-files/family-files.tsx`, with the programme as a PDF and a calendar file under it. Downloading everything at once and the number of pages are left out |
| [App-Vendors](screens/pictures/App-Vendors.jpg) ([html](screens/html/App-Vendors.html))<br>[Portal-Vendors](screens/pictures/Portal-Vendors.jpg) ([html](screens/html/Portal-Vendors.html)) | CP-26 | `vendors` | Built in Phase 2, 4e: /portal/wedding/vendors, `features/family-vendors/family-vendors.tsx`. The arrows on a phone's card look back as well as on. A vendor's photos are not counted |
| [App-VendorPick](screens/pictures/App-VendorPick.jpg) ([html](screens/html/App-VendorPick.html))<br>[Portal-Vendor](screens/pictures/Portal-Vendor.jpg) ([html](screens/html/Portal-Vendor.html)) | CP-26, CP-27 | `vendors` | Built in Phase 2, 4e: side by side at /portal/wedding/vendors/choose, `features/family-vendors/choose-vendor-screen.tsx`, and one vendor with its price, its answers and the conversation, which no board draws, at /portal/wedding/vendors/[optionId], `features/family-vendors/family-vendor-screen.tsx`. "Priya's pick" reads "Our pick"; that all are free and that tax is in the price are left out. "Who to ring" joined with 4f, `features/family-vendors/vendor-ring.tsx`, only where AMPM shows a vendor's contact |
| [App-Budget](screens/pictures/App-Budget.jpg) ([html](screens/html/App-Budget.html))<br>[Portal-Budget](screens/pictures/Portal-Budget.jpg) ([html](screens/html/Portal-Budget.html)) | CP-24, CP-25 | `budget` | Built in Phase 2, 3e: /portal/wedding/budget, `features/own-weddings/family-budget.tsx`; one payment at /portal/wedding/payments/[milestoneId], `features/own-weddings/family-payment-screen.tsx` (3d); one line at /portal/wedding/budget/[lineId], `features/own-weddings/family-budget-line-screen.tsx` (3b). The board’s promise (“If a line moves by more than 10%, we ask you again”) is left out: the family is asked for every new amount, Finance may correct one, and the wording is AMPM’s to give |
| [App-Approvals](screens/pictures/App-Approvals.jpg) ([html](screens/html/App-Approvals.html))<br>[Portal-Approvals](screens/pictures/Portal-Approvals.jpg) ([html](screens/html/Portal-Approvals.html)) | CP-35 | `creative` | Built in Phase 2, 2b: /portal/approvals, `features/portal/approvals-tab.tsx`, and what is decided at /portal/approvals/decided. Hotel proposals first, each answered on its own page |
| [App-Approve](screens/pictures/App-Approve.jpg) ([html](screens/html/App-Approve.html))<br>[Portal-Approve](screens/pictures/Portal-Approve.jpg) ([html](screens/html/Portal-Approve.html)) | CP-29 | `creative` | Built in Phase 2, 5b: /portal/wedding/designs/[designId], `features/family-designs/family-design-screen.tsx`, with the list no board draws at /portal/wedding/designs, `features/family-designs/family-designs.tsx` (CP-28). Choosing a version shows it, in place of "Compare with version 1"; the tick on a comment that was dealt with is left out |
| [App-Changes](screens/pictures/App-Changes.jpg) ([html](screens/html/App-Changes.html)) | CP-29 | `creative` | Built in Phase 2, 5b: a sheet on both, `features/family-designs/design-answers.tsx`. "Add a photo you like" is left out: they send it on their Files page (5d) |
| [App-Approved](screens/pictures/App-Approved.jpg) ([html](screens/html/App-Approved.html)) | CP-29 | `creative` | Built in Phase 2, 5b: a card on the design's own page, on both, with what is next to decide, `features/family-designs/settled-card.tsx` |
| [App-Invite](screens/pictures/App-Invite.jpg) ([html](screens/html/App-Invite.html))<br>[Portal-Invites](screens/pictures/Portal-Invites.jpg) ([html](screens/html/Portal-Invites.html)) | CP-30 | `creative` |Built in Phase 2, 5c: the Invitations tab, /portal/wedding/invitations, `features/family-invitations/family-invitations.tsx`, which at a desk is the board’s page, and /portal/wedding/invitations/[invitationId], `features/family-invitations/family-invitation-screen.tsx`, which on a phone is. The days they go out, the counts, the language and "See what they see" come with the sending (Phase 3) |
| [App-Requests](screens/pictures/App-Requests.jpg) ([html](screens/html/App-Requests.html))<br>[Portal-Requests](screens/pictures/Portal-Requests.jpg) ([html](screens/html/Portal-Requests.html)) | CP-36 | `creative` | Built in Phase 2, 2d: /portal/wedding/requests, `features/requests/requests-screen.tsx`. No photo until files (5d) |
| [App-NewRequest](screens/pictures/App-NewRequest.jpg) ([html](screens/html/App-NewRequest.html)) | CP-36 | `creative` | Built in Phase 2, 2d: /portal/wedding/requests/new, `features/requests/new-request-screen.tsx`. Browser: the form is on Portal-Requests |
| [App-Request](screens/pictures/App-Request.jpg) ([html](screens/html/App-Request.html))<br>[Portal-Request](screens/pictures/Portal-Request.jpg) ([html](screens/html/Portal-Request.html)) | CP-37 | `creative` | Built in Phase 2, 2d: /portal/wedding/requests/[requestId], `features/requests/request-screen.tsx`. What a change costs is on the request’s own page, not a column (3f): `features/wedding-requests/request-cost.tsx` |
| [App-Menu](screens/pictures/App-Menu.jpg) ([html](screens/html/App-Menu.html))<br>[Portal-Menu](screens/pictures/Portal-Menu.jpg) ([html](screens/html/Portal-Menu.html)) | CP-34 | `menus-id` | Built (Phase 3, 4c, D-380): /portal/wedding/menus, `features/family-menus/family-menus.tsx`, and /portal/wedding/menus/[menuId], `features/family-menus/family-menu.tsx`; without the plate price, the tasting day and the counts of what guests eat, which stay with the team. The team's pages follow it (4b, D-379): /weddings/[projectId]/menus, `features/wedding-menus/wedding-menus.tsx`, and /weddings/[projectId]/menus/[menuId], `features/wedding-menus/menu-screen.tsx`. The mark for a dish that is not vegetarian is a triangle, where the board has a dot. |
| [App-Guests](screens/pictures/App-Guests.jpg) ([html](screens/html/App-Guests.html))<br>[Portal-Guests](screens/pictures/Portal-Guests.jpg) ([html](screens/html/Portal-Guests.html)) | CP-31, CP-33 | `guests` | Built in Phase 3, 3d: /portal/wedding/guests, `features/family-guests/family-guests.tsx`. The households have a search and four replies to pick from, and open on their people (CP-32); on a phone they stand under the numbers |
| [App-Offline](screens/pictures/App-Offline.jpg) ([html](screens/html/App-Offline.html)) | CP-20 | `offline-first` | The banner itself is `OfflineBanner`, restyled in step 2 |
| [App-After](screens/pictures/App-After.jpg) ([html](screens/html/App-After.html))<br>[Portal-After](screens/pictures/Portal-After.jpg) ([html](screens/html/Portal-After.html)) | CP-40, CP-41 | `closure` |  |

## Admin workspace: in the code today

| Boards | Wireframe | Route | File | Step | Note |
|---|---|---|---|---|---|
| [Admin-Home](screens/pictures/Admin-Home.jpg) ([html](screens/html/Admin-Home.html)) | TW-01 | /home | `features/dashboard/dashboard-screen.tsx` | 6 | “Yours today” came with tasks (Phase 2, 2c), and “What is late” with 6a (`features/wedding-late/late-weddings-panel.tsx`), where the board has “The next 14 days”, which needs run-of-show and is left out, not faked |
| [Admin-Inbox](screens/pictures/Admin-Inbox.jpg) ([html](screens/html/Admin-Inbox.html)) | TW-98 | /chat | `features/chat-console/chat-console-screen.tsx` | 7 |  |
| [Admin-Enquiries](screens/pictures/Admin-Enquiries.jpg) ([html](screens/html/Admin-Enquiries.html)) | TW-26, TW-27 | /enquiries, /enquiries/[id] | `features/consultancy-admin/enquiries-list-screen.tsx`<br>`features/consultancy-admin/enquiry-detail-screen.tsx` | 7 |  |
| [Admin-Proposal](screens/pictures/Admin-Proposal.jpg) ([html](screens/html/Admin-Proposal.html)) | TW-28 | /enquiries/[id] | `features/consultancy-admin/proposal-create-form.tsx`<br>`features/consultancy-admin/proposal-edit-form.tsx` | 7 |  |
| [Admin-Leads](screens/pictures/Admin-Leads.jpg) ([html](screens/html/Admin-Leads.html)) | TW-10 | /leads | `features/sales/leads-list-screen.tsx`<br>`features/sales/leads-board.tsx` | 6 |  |
| [Admin-Lead](screens/pictures/Admin-Lead.jpg) ([html](screens/html/Admin-Lead.html)) | TW-11 | /leads/[id] | `features/sales/lead-detail-screen.tsx` | 6 |  |
| [Admin-Accounts](screens/pictures/Admin-Accounts.jpg) ([html](screens/html/Admin-Accounts.html)) | TW-12 | /leads/accounts | `features/accounts/accounts-list-screen.tsx` | 6 |  |
| [Admin-Account](screens/pictures/Admin-Account.jpg) ([html](screens/html/Admin-Account.html)) | TW-13, TW-14 | /leads/accounts/[accountId] | `features/accounts/account-detail-screen.tsx` | 6 |  |
| [Admin-Hotels](screens/pictures/Admin-Hotels.jpg) ([html](screens/html/Admin-Hotels.html)) | TW-21 | /hotels-admin | `features/hotels-admin/hotels-list-screen.tsx` | 8 |  |
| [Admin-Hotel](screens/pictures/Admin-Hotel.jpg) ([html](screens/html/Admin-Hotel.html)) | TW-22 | /hotels-admin/[hotelId], …/details | `features/hotels-admin/hotel-media-screen.tsx`<br>`features/hotels-admin/hotel-details-screen.tsx` | 8 |  |
| [Admin-Rates](screens/pictures/Admin-Rates.jpg) ([html](screens/html/Admin-Rates.html)) | TW-23 | /hotels-admin/[hotelId]/rates | `features/hotels-admin/hotel-rates-screen.tsx` | 8 | Our cost only in the dashed panel |
| [Admin-Checks](screens/pictures/Admin-Checks.jpg) ([html](screens/html/Admin-Checks.html)) | TW-24 | /hotels-admin/verifications | `features/hotels-admin/verification-queue-screen.tsx` | 8 |  |
| [Admin-Destinations](screens/pictures/Admin-Destinations.jpg) ([html](screens/html/Admin-Destinations.html)) | TW-20 | /hotels-admin/destinations | `features/hotels-admin/destinations-screen.tsx` | 8 |  |
| [Admin-Forms](screens/pictures/Admin-Forms.jpg) ([html](screens/html/Admin-Forms.html)) | TW-99 | /hotels-admin/requests | `features/hotel-info-requests/info-requests-screen.tsx` | 8 |  |
| [Admin-Import](screens/pictures/Admin-Import.jpg) ([html](screens/html/Admin-Import.html)) | TW-25 | /hotels-admin/import | `features/hotels-admin/hotel-import-screen.tsx` | 8 |  |
| [Admin-Payments](screens/pictures/Admin-Payments.jpg) ([html](screens/html/Admin-Payments.html)) | TW-80 | /finance, /finance/reconciliation | `features/finance/finance-screen.tsx`<br>`features/finance/reconciliation-screen.tsx` | 9 | Subscription payments since Phase 1. What families owe and what AMPM owes hotels and vendors: Phase 2, 3d, /finance/weddings, `features/wedding-payments/owed-screen.tsx` |
| [Admin-Reports](screens/pictures/Admin-Reports.jpg) ([html](screens/html/Admin-Reports.html)) | TW-83 | /finance/reports, /finance, /leads/funnel | `features/reports/reports-screen.tsx`, `report-screen.tsx`<br>`features/finance/finance-screen.tsx`<br>`features/sales/lead-funnel-screen.tsx` | 9 | The hub and six reports over weddings are Phase 2, 6c. “Download” is on each report |
| [Admin-People](screens/pictures/Admin-People.jpg) ([html](screens/html/Admin-People.html)) | TW-90 | /admin/users, /admin/users/[userId] | `features/admin/staff-users-screen.tsx`<br>`features/admin/staff-user-detail-screen.tsx` | 9 |  |
| [Admin-Roles](screens/pictures/Admin-Roles.jpg) ([html](screens/html/Admin-Roles.html)) | TW-91 | /admin/roles | `features/admin/roles-screen.tsx` | 9 |  |
| [Admin-Plans](screens/pictures/Admin-Plans.jpg) ([html](screens/html/Admin-Plans.html)) | TW-92 | /admin/plans | `features/plans-admin/plans-screen.tsx` | 9 |  |
| [Admin-Lists](screens/pictures/Admin-Lists.jpg) ([html](screens/html/Admin-Lists.html)) | TW-93 | /admin/reference-data | `features/admin/reference-data-screen.tsx` | 9 |  |
| [Admin-Messages](screens/pictures/Admin-Messages.jpg) ([html](screens/html/Admin-Messages.html)) | TW-94 | /admin/notification-templates | `features/admin/notification-templates-screen.tsx` | 9 |  |
| [Admin-Rules](screens/pictures/Admin-Rules.jpg) ([html](screens/html/Admin-Rules.html)) | TW-95 | /admin/configuration | `features/admin/configuration-screen.tsx` | 9 | The limits of a large change joined in Phase 2, 3f |
| [Admin-History](screens/pictures/Admin-History.jpg) ([html](screens/html/Admin-History.html)) | TW-96 | /admin/audit | `features/admin/audit-log-screen.tsx` | 9 |  |
| [Staff-SignIn](screens/pictures/Staff-SignIn.jpg) ([html](screens/html/Staff-SignIn.html))<br>[Staff-Code](screens/pictures/Staff-Code.jpg) ([html](screens/html/Staff-Code.html))<br>[Team-SignIn](screens/pictures/Team-SignIn.jpg) ([html](screens/html/Team-SignIn.html)) | AUTH-01 | /sign-in | `features/auth/staff-sign-in-screen.tsx`<br>`features/auth/staff-sign-in-forms.tsx` | 4 |  |
| [Staff-Setup](screens/pictures/Staff-Setup.jpg) ([html](screens/html/Staff-Setup.html)) | AUTH-05 | /activate | `features/auth/ampm-activate-screen.tsx`<br>`features/auth/authenticator-forms.tsx` | 4 |  |
| [Staff-Reset](screens/pictures/Staff-Reset.jpg) ([html](screens/html/Staff-Reset.html)) | AUTH-03 | /reset-password | `features/auth/reset-password-screen.tsx` | 4 |  |
| [Staff-Help](screens/pictures/Staff-Help.jpg) ([html](screens/html/Staff-Help.html)) | AUTH-04 | website /access-help | *web* `components/access-help` | 10 |  |
| [Admin-States](screens/pictures/Admin-States.jpg) ([html](screens/html/Admin-States.html)) | every screen | every route | `packages/ui/src/components/state-view`<br>`packages/ui/src/components/empty-state`<br>`packages/ui/src/components/error-state` | 3 | The six states are shared components |
| [Admin-Weddings](screens/pictures/Admin-Weddings.jpg) ([html](screens/html/Admin-Weddings.html)) | TW-30 | /weddings | `features/weddings/weddings-list-screen.tsx` | Phase 2, 1b | Readiness and what each waits for join with their slices |
| [Admin-NewWedding](screens/pictures/Admin-NewWedding.jpg) ([html](screens/html/Admin-NewWedding.html)) | TW-31 | /weddings/new, /weddings/[projectId]/edit | `features/weddings/wedding-form-screen.tsx` | Phase 2, 1b |  |
| [Admin-Wedding](screens/pictures/Admin-Wedding.jpg) ([html](screens/html/Admin-Wedding.html)) | TW-32 | /weddings/[projectId] | `features/weddings/wedding-screen.tsx` | Phase 2, 1b | The parts that exist, its functions by day, its approved money and margin, and the large changes to look at (3f, `features/wedding-changes/changes-panel.tsx`) and what is late (6a, `features/wedding-late/wedding-late-panel.tsx`) among them; readiness joins with its slice |
| [Admin-Function](screens/pictures/Admin-Function.jpg) ([html](screens/html/Admin-Function.html)) | TW-34, TW-35 | /weddings/[projectId]/functions, /weddings/[projectId]/functions/[functionId] | `features/wedding-functions/wedding-functions.tsx`<br>`features/wedding-functions/function-screen.tsx` | Phase 2, 1g | The programme stands where the running order is; checks, vendors, dinner and the rain plan join with their slices |

## Admin workspace: waits for its module

No API and no route yet.

| Boards | Wireframe | Card | Note |
|---|---|---|---|
| [Admin-Members](screens/pictures/Admin-Members.jpg) ([html](screens/html/Admin-Members.html)) | TW-33 | `projects` |  |
| [Admin-Files](screens/pictures/Admin-Files.jpg) ([html](screens/html/Admin-Files.html)) | TW-44 | `projects` |Built in Phase 2, 5d: the Files tab of a wedding, /weddings/[projectId]/files, `features/wedding-files/wedding-files.tsx`. "See what they see" and the designs as rows are left out |
| [Admin-Calendar](screens/pictures/Admin-Calendar.jpg) ([html](screens/html/Admin-Calendar.html)) | TW-02 | `projects` | `home/calendar.tsx`, `features/calendar/calendar-screen.tsx` (Phase 2, 6b): month and week, for a desk and a phone. Calls and meetings, “Who’s away” and “Add” are left out, not faked; “On your phone” is ours |
| [Admin-Budget](screens/pictures/Admin-Budget.jpg) ([html](screens/html/Admin-Budget.html)) | TW-36, TW-37 | `budget` | Built in Phase 2, 3b: /weddings/[projectId]/budget, `features/wedding-budget/wedding-budget.tsx`, and one line at /weddings/[projectId]/budget/[lineId], `features/wedding-budget/budget-line-screen.tsx`. What was spent, cost by cost, and the contract that pays for a line joined with 3c; the changes to look at with 3f, above the lines instead of the board’s chip. A wedding's contracts have no board: they follow this one, at /weddings/[projectId]/contracts, `features/wedding-contracts/wedding-contracts.tsx`, and /weddings/[projectId]/contracts/[contractId], `features/wedding-contracts/contract-screen.tsx` |
| [Admin-Invoices](screens/pictures/Admin-Invoices.jpg) ([html](screens/html/Admin-Invoices.html)) | TW-81, TW-82 | `budget` | Built in Phase 2, 3d: /weddings/[projectId]/payments, `features/wedding-payments/wedding-payments.tsx`, one milestone at /weddings/[projectId]/payments/[milestoneId], `features/wedding-payments/milestone-screen.tsx`, and one invoice from a hotel or a vendor at /weddings/[projectId]/bills/[billId], `features/wedding-payments/bill-screen.tsx`. Built apart from the board: an invoice is made in AMPM's accounts software, so there is no “Goes out” day and no tax. A family's own page for one payment is /portal/wedding/payments/[milestoneId], `features/own-weddings/family-payment-screen.tsx`; it has no board |
| [Admin-VendorOptions](screens/pictures/Admin-VendorOptions.jpg) ([html](screens/html/Admin-VendorOptions.html)) | TW-38, TW-39 | `vendors` | TW-38 built in Phase 2, 4c: /weddings/[projectId]/vendors, `features/wedding-vendors/wedding-vendors.tsx`, and one vendor at /weddings/[projectId]/vendors/[optionId], `features/wedding-vendors/vendor-option-screen.tsx`. The chips count what vendors do, as drawn; each kind of work has a card of its own instead of one card at a time. The prices, the quotes, the margin and "Our pick" joined with 4d, `features/wedding-vendors/option-table.tsx`; on the vendor there, what the family pays is `features/vendor-prices/vendor-price.tsx` (TW-39) and what the vendor asks `features/vendor-prices/quotes-panel.tsx` (TW-62). "Remind them" and the conversation with the family joined with 4e, `features/wedding-vendors/remind-about-vendors.tsx` and `option-talk.tsx`. |
| [Admin-Vendors](screens/pictures/Admin-Vendors.jpg) ([html](screens/html/Admin-Vendors.html)) | TW-60 | `vendors` | Built in Phase 2, 4b: /vendors, `features/vendors/vendors-list-screen.tsx`, with what vendors do at /vendors/categories, `features/vendors/vendor-categories-screen.tsx`. "Artists and stage" is one of the chips, not a menu entry. The columns for a vendor’s weddings, next job and contract joined with 4f; the first reads “Weddings”, for room. |
| [Admin-Vendor](screens/pictures/Admin-Vendor.jpg) ([html](screens/html/Admin-Vendor.html)) | TW-61, TW-62, TW-63 | `vendors` | Built in Phase 2, 4b: /vendors/[vendorId], `features/vendors/vendor-screen.tsx`, its form at /edit, `features/vendors/vendor-form-screen.tsx`, the pictures of its work at /photos, `features/vendors/vendor-photos-screen.tsx`, and "See what families see" at /preview, `features/vendors/vendor-preview-screen.tsx`. Its weddings joined with 4c, `features/wedding-vendors/vendor-weddings-panel.tsx`. What it asked us joined with 4d, `features/vendor-prices/vendor-asked-panel.tsx`. "Work with us" joined with 4f, in the panel of its weddings. A wedding's contracts, invoices and what the vendor brings (TW-63) are on the vendor's page of that wedding: `features/vendor-delivery/vendor-papers-panel.tsx` and `features/vendor-delivery/delivery-panel.tsx`. Papers with an end date other than contracts, "How it went" and "Ask for a quote" are left out: the first two are in no data design, and nothing is sent to a vendor from the platform. |
| [Admin-Designs](screens/pictures/Admin-Designs.jpg) ([html](screens/html/Admin-Designs.html)) | TW-40 | `creative` | Built in Phase 2, 5a: the Designs tab, /weddings/[projectId]/designs, `features/wedding-designs/wedding-designs.tsx`, and a design's own page, /designs/[designId], `features/wedding-designs/design-page.tsx`, which has the board’s large panel with its versions and buttons. On the tab that panel is for the design the family has had longest, and opens it. The numbered marks and "Answer Kabir" joined with 5b, `features/wedding-designs/family-talk.tsx`, without a tick for a comment that was dealt with. The label is "With the family", as everywhere else. |
| [Admin-Invitations](screens/pictures/Admin-Invitations.jpg) ([html](screens/html/Admin-Invitations.html)) | TW-41 | `creative` |Built in Phase 2, 5c: the Invitations tab, /weddings/[projectId]/invitations, `features/wedding-invitations/wedding-invitations.tsx`, and an invitation's own page, /weddings/[projectId]/invitations/[invitationId], `features/wedding-invitations/invitation-page.tsx`. "Sent so far" and "Next batch" built in Phase 3, 3b: `features/guest-messages/sent-so-far.tsx` on the tab, the batch form on a page of its own, /weddings/[projectId]/invitations/send, `features/guest-messages/send-invitation-screen.tsx`, and one batch at /weddings/[projectId]/invitations/sent/[batchId], `features/guest-messages/sent-batch-screen.tsx`. The reminders, not on the board, in 3c: `features/guest-messages/reminders-panel.tsx` |
| [Admin-Requests](screens/pictures/Admin-Requests.jpg) ([html](screens/html/Admin-Requests.html)) | TW-42 | `creative` | Built in Phase 2, 2e: /weddings/[projectId]/requests, /weddings/requests and /weddings/requests/[requestId], `features/wedding-requests/wedding-requests.tsx`. What a change costs is on the request’s own page, not a column (3f): `features/wedding-requests/request-cost.tsx` |
| [Admin-Approvals](screens/pictures/Admin-Approvals.jpg) ([html](screens/html/Admin-Approvals.html)) | TW-43 | `creative` | Built in Phase 2, 2b: /weddings/[projectId]/approvals, `features/wedding-approvals/wedding-approvals.tsx` |
| [Admin-Tasks](screens/pictures/Admin-Tasks.jpg) ([html](screens/html/Admin-Tasks.html)) | TW-70 | `tasks` | Built in Phase 2, 2c: /tasks, `features/tasks/tasks-screen.tsx` |
| [Admin-Task](screens/pictures/Admin-Task.jpg) ([html](screens/html/Admin-Task.html)) | TW-71 | `tasks` | Built in Phase 2, 2c: /tasks/[taskId], `features/tasks/task-screen.tsx` |
| [Admin-Guests](screens/pictures/Admin-Guests.jpg) ([html](screens/html/Admin-Guests.html)) | TW-50 | `guests` | Built in Phase 3, 1b: /guests, `features/guests/guests-list-screen.tsx`. |
| [Admin-Household](screens/pictures/Admin-Household.jpg) ([html](screens/html/Admin-Household.html)) | TW-51 | `guests` | Built in Phase 3, 1b: /guests/[projectId]/[householdId], `features/guests/household-screen.tsx`, its form at /edit and /guests/new; its identity documents in 7b, `features/identity/`. |
| [Admin-GuestImport](screens/pictures/Admin-GuestImport.jpg) ([html](screens/html/Admin-GuestImport.html)) | TW-58 | `guests` | Built in Phase 3, 1d: /guests/import, `features/guests/guest-import-screen.tsx`. |
| [Admin-Attendance](screens/pictures/Admin-Attendance.jpg) ([html](screens/html/Admin-Attendance.html)) | TW-52 | `rsvp` | Built in Phase 3, 1c: /guests/headcount, `features/guests/headcount-screen.tsx`. |
| [Admin-Calls](screens/pictures/Admin-Calls.jpg) ([html](screens/html/Admin-Calls.html)) | TW-53, TW-54 | `rsvp` | The links, their messages and the shared ones built in Phase 3, 3b: /guests/links, `features/guest-links/guest-links-screen.tsx`. The calls built in 3c as its first view, `features/guest-calls/calls-queue.tsx`, without "Print the list" and "Average reply time" (D-375) |
| [Admin-GuestHelp](screens/pictures/Admin-GuestHelp.jpg) ([html](screens/html/Admin-GuestHelp.html)) | TW-57 | `rsvp` | Built in Phase 3, 2e: /guests/help, `features/guest-help/guest-help-screen.tsx`, and one request at /guests/help/[projectId]/[helpId]. "What guests ask for most", "Write one down" and the red age are left out (docs/wireframes.md TW-57). |
| [Admin-Rooms](screens/pictures/Admin-Rooms.jpg) ([html](screens/html/Admin-Rooms.html)) | TW-55 | `rooms-travel` |  |
| [Admin-Travel](screens/pictures/Admin-Travel.jpg) ([html](screens/html/Admin-Travel.html)) | TW-56 | `rooms-travel` |  |
| [Admin-Production](screens/pictures/Admin-Production.jpg) ([html](screens/html/Admin-Production.html)) | TW-64 | `run-of-show` | Built in Phase 4, 1e: /weddings/[projectId]/production, `features/wedding-production/wedding-production-page.tsx`, on every screen; the timeline of tests is the order of the stage needs (D-406). |
| [Admin-RunOfShow](screens/pictures/Admin-RunOfShow.jpg) ([html](screens/html/Admin-RunOfShow.html)) | TW-73 | `run-of-show` | Built in Phase 4, 2b: /weddings/[projectId]/run-of-show, `features/run-of-show/run-of-show-page.tsx`; "On the night" comes with the live view, 5b (D-408). |
| [Admin-Readiness](screens/pictures/Admin-Readiness.jpg) ([html](screens/html/Admin-Readiness.html)) | TW-74 | `run-of-show` | Built in Phase 4, 1c: /weddings/[projectId]/readiness, `features/wedding-readiness/wedding-readiness-page.tsx`; AMPM's own list on /admin/reference-data, `features/admin/checklist-template-panel.tsx` (D-404). |
| [Admin-Incidents](screens/pictures/Admin-Incidents.jpg) ([html](screens/html/Admin-Incidents.html)) | TW-75 | `staffing` |  |
| [Admin-Roster](screens/pictures/Admin-Roster.jpg) ([html](screens/html/Admin-Roster.html)) | TW-72 | `staffing` | Built in Phase 4, 2d: /weddings/[projectId]/roster, `features/roster/roster-page.tsx` (D-410). |
| [Admin-Closing](screens/pictures/Admin-Closing.jpg) ([html](screens/html/Admin-Closing.html)) | TW-45, TW-84 | `closure` |  |

## Team app: in the code today

The staff routes below 768. Same data as the admin boards, phone layout.

| Boards | Wireframe | Route | File | Step | Note |
|---|---|---|---|---|---|
| [Team-Leads](screens/pictures/Team-Leads.jpg) ([html](screens/html/Team-Leads.html)) | TW-10 | /leads | `features/sales/leads-list-screen.tsx`<br>`features/sales/leads-list.tsx` | 6 |  |
| [Team-Inbox](screens/pictures/Team-Inbox.jpg) ([html](screens/html/Team-Inbox.html)) | TW-98 | /chat | `features/chat-console/chat-console-screen.tsx` | 7 |  |
| [Team-Chat](screens/pictures/Team-Chat.jpg) ([html](screens/html/Team-Chat.html)) | TW-98 | /chat/[id] | `features/chat-console/chat-conversation-screen.tsx` | 7 |  |
| [Team-Enquiry](screens/pictures/Team-Enquiry.jpg) ([html](screens/html/Team-Enquiry.html)) | TW-27 | /enquiries/[id] | `features/consultancy-admin/enquiry-detail-screen.tsx` | 7 |  |
| [Team-More](screens/pictures/Team-More.jpg) ([html](screens/html/Team-More.html)) | — | /account | `features/account/account-screen.tsx` | 7 | The sync list waits for `offline-first` |
| [Team-Weddings](screens/pictures/Team-Weddings.jpg) ([html](screens/html/Team-Weddings.html)) | TW-30 | /weddings | `features/weddings/weddings-list-screen.tsx` | Phase 2, 1b |  |
| [Team-Wedding](screens/pictures/Team-Wedding.jpg) ([html](screens/html/Team-Wedding.html)) | TW-32 | /weddings/[projectId] | `features/weddings/wedding-screen.tsx` | Phase 2, 1b | As Admin-Wedding |

## Team app: waits for its module

| Boards | Wireframe | Card | Note |
|---|---|---|---|
| [Team-Tasks](screens/pictures/Team-Tasks.jpg) ([html](screens/html/Team-Tasks.html)) | TW-70 | `tasks` | Built in Phase 2, 2c: /tasks, as Admin-Tasks. Ticking with no signal waits for Phase 4; `/field-notes` is the trial of it |
| [Team-FindGuest](screens/pictures/Team-FindGuest.jpg) ([html](screens/html/Team-FindGuest.html)) | TW-50 | `guests` | Built in Phase 3, 6f: /guests/find, with their room, their journey and their food. Checking in at a function, the code and working with no signal wait for Phase 4 |
| [Team-Arrivals](screens/pictures/Team-Arrivals.jpg) ([html](screens/html/Team-Arrivals.html)) | TW-56 | `rooms-travel` | Built in Phase 3, 6e: /guests/arrivals, with the cars beside the list. Working with no signal waits for Phase 4 |
| [Team-Today](screens/pictures/Team-Today.jpg) ([html](screens/html/Team-Today.html)) | TW-01, TW-76 | `run-of-show` |  |
| [Team-Live](screens/pictures/Team-Live.jpg) ([html](screens/html/Team-Live.html)) | TW-73, TW-76 | `run-of-show` |  |
| [Team-Readiness](screens/pictures/Team-Readiness.jpg) ([html](screens/html/Team-Readiness.html)) | TW-74 | `run-of-show` | The same page on a phone, without "Call hotel" (D-404). |
| [Team-Exception](screens/pictures/Team-Exception.jpg) ([html](screens/html/Team-Exception.html)) | TW-74 | `run-of-show` | Built in Phase 4, 1c: `features/wedding-readiness/ask-exception-sheet.tsx` and `answer-exception-sheet.tsx`. |
| [Team-Incident](screens/pictures/Team-Incident.jpg) ([html](screens/html/Team-Incident.html)) | TW-75 | `staffing` |  |
| [Team-Console](screens/pictures/Team-Console.jpg) ([html](screens/html/Team-Console.html)) | TW-76 | `staffing` |  |

## Guest RSVP: waits for its module

Paper from edge to edge, no sign-in.

| Boards | Wireframe | Card | Note |
|---|---|---|---|
| [Rsvp-1-Welcome](screens/pictures/Rsvp-1-Welcome.jpg) ([html](screens/html/Rsvp-1-Welcome.html)) | GR-01 | `rsvp` | Built in Phase 3, 2c: the website, /rsvp, `apps/web/src/features/rsvp/welcome-page.tsx`; the language switch in 2f, `language-switch.tsx`. |
| [Rsvp-2-Household](screens/pictures/Rsvp-2-Household.jpg) ([html](screens/html/Rsvp-2-Household.html)) | GR-02 | `rsvp` | Built in Phase 3, 2c: /rsvp/household, `apps/web/src/features/rsvp/household-page.tsx`. |
| [Rsvp-3-Coming](screens/pictures/Rsvp-3-Coming.jpg) ([html](screens/html/Rsvp-3-Coming.html))<br>[Rsvp-Laptop](screens/pictures/Rsvp-Laptop.jpg) ([html](screens/html/Rsvp-Laptop.html)) | GR-03 | `rsvp` | Built in Phase 3, 2c: /rsvp/coming, `apps/web/src/features/rsvp/coming-page.tsx`. |
| [Rsvp-4-Meals](screens/pictures/Rsvp-4-Meals.jpg) ([html](screens/html/Rsvp-4-Meals.html)) | GR-04 | `rsvp` | Built in Phase 3, 2d: /rsvp/meals, `apps/web/src/features/rsvp/meals-page.tsx`. |
| [Rsvp-5-Travel](screens/pictures/Rsvp-5-Travel.jpg) ([html](screens/html/Rsvp-5-Travel.html)) | GR-05 | `rsvp` | Built in Phase 3, 6b: /rsvp/travel, `apps/web/src/features/rsvp/travel-page.tsx`; the ID for the hotel in 7b, a page of its own that has no board: /rsvp/identity, `identity-page.tsx`. |
| [Rsvp-6-Review](screens/pictures/Rsvp-6-Review.jpg) ([html](screens/html/Rsvp-6-Review.html)) | GR-06 | `rsvp` | Built in Phase 3, 2d: /rsvp/check, `apps/web/src/features/rsvp/check-page.tsx`. |
| [Rsvp-7-Done](screens/pictures/Rsvp-7-Done.jpg) ([html](screens/html/Rsvp-7-Done.html)) | GR-07 | `rsvp` | Built in Phase 3, 2d: /rsvp/done, `apps/web/src/features/rsvp/done-page.tsx`. |
| [Rsvp-Problem](screens/pictures/Rsvp-Problem.jpg) ([html](screens/html/Rsvp-Problem.html)) | GR-08 | `rsvp` | Built in Phase 3, 2c: wherever a link has stopped, `apps/web/src/features/rsvp/`. |
| [Rsvp-Correction](screens/pictures/Rsvp-Correction.jpg) ([html](screens/html/Rsvp-Correction.html)) | GR-09 | `rsvp` | Built in Phase 3, 2d: /rsvp/ask, `apps/web/src/features/rsvp/ask-page.tsx`. |

## Website: in the code today

`Web-` is 1440 wide, `WebM-` is 390.

| Boards | Wireframe | Route | File | Step | Note |
|---|---|---|---|---|---|
| [Web-Home](screens/pictures/Web-Home.jpg) ([html](screens/html/Web-Home.html))<br>[WebM-Home](screens/pictures/WebM-Home.jpg) ([html](screens/html/WebM-Home.html)) | PUB-01 | / | *web* `features/home/home-page.tsx` | 10 |  |
| [Web-How](screens/pictures/Web-How.jpg) ([html](screens/html/Web-How.html))<br>[WebM-How](screens/pictures/WebM-How.jpg) ([html](screens/html/WebM-How.html)) | PUB-02, PUB-07 | /how-it-works | *web* `features/how-it-works/how-it-works-page.tsx` | 10 | The price still comes from the API |
| [Web-Services](screens/pictures/Web-Services.jpg) ([html](screens/html/Web-Services.html))<br>[WebM-Services](screens/pictures/WebM-Services.jpg) ([html](screens/html/WebM-Services.html)) | PUB-03 | /services | *web* `features/services/services-page.tsx` | 10 |  |
| [Web-Destinations](screens/pictures/Web-Destinations.jpg) ([html](screens/html/Web-Destinations.html))<br>[WebM-Destinations](screens/pictures/WebM-Destinations.jpg) ([html](screens/html/WebM-Destinations.html)) | PUB-04 | /destinations, /destinations/[slug] | *web* `features/destinations/destinations-page.tsx`<br>*web* `features/destinations/destination-page.tsx` | 10 |  |
| [Web-About](screens/pictures/Web-About.jpg) ([html](screens/html/Web-About.html))<br>[WebM-About](screens/pictures/WebM-About.jpg) ([html](screens/html/WebM-About.html)) | PUB-05 | /about | *web* `features/about/about-page.tsx` | 10 |  |
| [Web-Contact](screens/pictures/Web-Contact.jpg) ([html](screens/html/Web-Contact.html))<br>[WebM-Contact](screens/pictures/WebM-Contact.jpg) ([html](screens/html/WebM-Contact.html)) | PUB-06 | /contact | *web* `components/contact-form.tsx` | 10 |  |
| [Web-Thanks](screens/pictures/Web-Thanks.jpg) ([html](screens/html/Web-Thanks.html))<br>[WebM-Thanks](screens/pictures/WebM-Thanks.jpg) ([html](screens/html/WebM-Thanks.html)) | PUB-09 | /contact (sent) | *web* `components/contact/request-received.tsx` | 10 |  |
| [Web-Privacy](screens/pictures/Web-Privacy.jpg) ([html](screens/html/Web-Privacy.html))<br>[Web-Terms](screens/pictures/Web-Terms.jpg) ([html](screens/html/Web-Terms.html)) | PUB-08 | /privacy, /terms, /refunds | *web* `features/legal/legal-document-page.tsx` | 10 | Layout only. The words are AMPM's |
| [Web-NotFound](screens/pictures/Web-NotFound.jpg) ([html](screens/html/Web-NotFound.html)) | — | any wrong address | *web* `features/errors/not-found-page.tsx` | 10 |  |
| [WebM-Menu](screens/pictures/WebM-Menu.jpg) ([html](screens/html/WebM-Menu.html)) | — | the menu on a phone | *web* `components/site/mobile-menu-panel.tsx` | 10 |  |
| [Hotel-1-Start](screens/pictures/Hotel-1-Start.jpg) ([html](screens/html/Hotel-1-Start.html)) | HF-01 to HF-03 | /hotel-form | *web* `features/hotel-form/welcome-step.tsx`<br>*web* `features/hotel-form/identity-step.tsx` | 11 |  |
| [Hotel-2-Overview](screens/pictures/Hotel-2-Overview.jpg) ([html](screens/html/Hotel-2-Overview.html))<br>[Hotel-2-Phone](screens/pictures/Hotel-2-Phone.jpg) ([html](screens/html/Hotel-2-Phone.html)) | HF-04 | /hotel-form/overview | *web* `features/hotel-form/overview-screen.tsx` | 11 |  |
| [Hotel-3-Section](screens/pictures/Hotel-3-Section.jpg) ([html](screens/html/Hotel-3-Section.html)) | HF-05 | /hotel-form/sections/[section] | *web* `features/hotel-form/sections` | 11 |  |
| [Hotel-4-Review](screens/pictures/Hotel-4-Review.jpg) ([html](screens/html/Hotel-4-Review.html)) | HF-06 | /hotel-form/review | *web* `features/hotel-form/review` | 11 |  |
| [Hotel-5-Status](screens/pictures/Hotel-5-Status.jpg) ([html](screens/html/Hotel-5-Status.html)) | HF-07 | /hotel-form/status | *web* `features/hotel-form/status` | 11 |  |

## Style guide

| Board | What it shows |
|---|---|
| [Guide-Look](screens/pictures/Guide-Look.jpg) ([html](screens/html/Guide-Look.html)) | Colours, function colours, arch, garland, moon, type |
| [Guide-Parts](screens/pictures/Guide-Parts.jpg) ([html](screens/html/Guide-Parts.html)) | Buttons, chips, tab bar, fields, states, internal panel |
| [Guide-Review](screens/pictures/Guide-Review.jpg) ([html](screens/html/Guide-Review.html)) | The sixteen usability fixes and the screen that carries each |

## Routes with no board of their own

These screens exist but weren't drawn. Restyle them with the same parts, taking the layout from the board named here.

| Route | File | Follow | Step |
|---|---|---|---|
| /account/notification-preferences | `features/notifications/notification-preferences-screen.tsx` | [Portal-Account](screens/pictures/Portal-Account.jpg) ([html](screens/html/Portal-Account.html)) | 5 |
| /portal/plan | `features/portal/plan-screen.tsx` | [Portal-Activate](screens/pictures/Portal-Activate.jpg) ([html](screens/html/Portal-Activate.html)) | 5 |
| /portal/chat, /portal/chat/new | `features/chat/chat-list-screen.tsx` | [Portal-Chat](screens/pictures/Portal-Chat.jpg) ([html](screens/html/Portal-Chat.html)) | 5 |
| /hotels/saved | `features/hotels/saved-hotels-screen.tsx` | [App-Compare](screens/pictures/App-Compare.jpg) ([html](screens/html/App-Compare.html)) | 4 |
| /enquiries/[id]/preview | `features/consultancy-admin/enquiry-client-preview-screen.tsx` | [Portal-Enquiry](screens/pictures/Portal-Enquiry.jpg) ([html](screens/html/Portal-Enquiry.html)) | 7 |
| /leads/funnel | `features/sales/lead-funnel-screen.tsx` | [Admin-Reports](screens/pictures/Admin-Reports.jpg) ([html](screens/html/Admin-Reports.html)) | 9 |
| /leads/saved-hotels | `features/accounts/client-saved-hotels-screen.tsx` | [Admin-Accounts](screens/pictures/Admin-Accounts.jpg) ([html](screens/html/Admin-Accounts.html)) | 6 |
| /leads/subscriptions/[subscriptionId] | `features/subscriptions/subscription-detail-screen.tsx` | [Admin-Account](screens/pictures/Admin-Account.jpg) ([html](screens/html/Admin-Account.html)) | 6 |
| /hotels-admin/new, /hotels-admin/[hotelId]/edit | `features/hotels-admin/hotel-profile-screen.tsx` | [Admin-Hotel](screens/pictures/Admin-Hotel.jpg) ([html](screens/html/Admin-Hotel.html)) | 8 |
| /hotels-admin/[hotelId]/documents | `features/hotels-admin/hotel-documents-screen.tsx` | [Admin-Files](screens/pictures/Admin-Files.jpg) ([html](screens/html/Admin-Files.html)) | 8 |
| /hotels-admin/[hotelId]/references | `features/hotels-admin/hotel-references-screen.tsx` | [Admin-Hotel](screens/pictures/Admin-Hotel.jpg) ([html](screens/html/Admin-Hotel.html)) | 8 |
| /hotels-admin/[hotelId]/preview | `features/hotels-admin/hotel-client-preview-screen.tsx` | [Portal-Hotel](screens/pictures/Portal-Hotel.jpg) ([html](screens/html/Portal-Hotel.html)) | 8 |
| /hotels-admin/requests/[requestId] | `features/hotel-info-requests/request-review-screen.tsx` | [Admin-Enquiries](screens/pictures/Admin-Enquiries.jpg) ([html](screens/html/Admin-Enquiries.html)) | 8 |
| /finance/reconciliation | `features/finance/reconciliation-screen.tsx` | [Admin-Payments](screens/pictures/Admin-Payments.jpg) ([html](screens/html/Admin-Payments.html)) | 9 |
| /admin | `features/admin/admin-console-screen.tsx` | [Admin-People](screens/pictures/Admin-People.jpg) ([html](screens/html/Admin-People.html)) | 9 |
| /admin/documents | `features/admin/documents-admin-screen.tsx` | [Admin-Files](screens/pictures/Admin-Files.jpg) ([html](screens/html/Admin-Files.html)) | 9 |
| /admin/legal | `features/admin/legal-texts-screen.tsx` | [Admin-Messages](screens/pictures/Admin-Messages.jpg) ([html](screens/html/Admin-Messages.html)) | 9 |
| /admin/notifications | `features/admin/notifications-log-screen.tsx` | [Admin-History](screens/pictures/Admin-History.jpg) ([html](screens/html/Admin-History.html)) | 9 |
| /admin/hotel-contributors, /admin/hotel-retention | `features/hotel-intake-admin/contributors-screen.tsx` | [Admin-History](screens/pictures/Admin-History.jpg) ([html](screens/html/Admin-History.html)) | 9 |
| /forgot-password | `features/auth/forgot-password-screen.tsx` | [Staff-Reset](screens/pictures/Staff-Reset.jpg) ([html](screens/html/Staff-Reset.html)) | 4 |
