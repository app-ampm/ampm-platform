# Screens

Every board, the page it is, and where that page is built. File paths are under `apps/mobile/src/features/` unless they start with *web*, which is `apps/web/src/`. Wireframe numbers are those of `docs/wireframes.md`; HF numbers are the hotel form's.

Every address and file here was checked against `main` at `481690fb`. If one has moved, `graphify query` finds it.

| Part | Step | Screens |
|---|---|---|
| Getting in, plans and home (client) | 3 | 9 |
| Getting in (team) | 3 | 4 |
| Finding a hotel (client) | 4 | 6 |
| Asking and the proposal (client) | 5 | 6 |
| After the yes (client) | 5 | 2 |
| Contract, deposit and room list (client) | 17 | 3 |
| The family’s wedding (client) | 6 | 22 |
| Team home, leads and clients | 7 | 13 |
| Hotels and rates (team) | 8 | 6 |
| Running a wedding (team) | 9 | 12 |
| Guests, rooms and travel (team) | 10 | 11 |
| Vendors and money (team) | 11 | 12 |
| Event days (team) | 12 | 10 |
| Settings (team) | 13 | 9 |
| Website | 14 | 18 |
| Guest RSVP | 15 | 18 |
| Hotel form | 16 | 2 |

## Getting in, plans and home (client)

Step 3

| Screen | Boards: laptop, phone | Wireframe | Address | File | Note |
|---|---|---|---|---|---|
| Sign in | [ALogin](screens/pictures/ALogin.jpg) ([html](screens/html/ALogin.html))<br>[AmLogin](screens/pictures/AmLogin.jpg) ([html](screens/html/AmLogin.html)) | AUTH-06 | /sign-in | `auth/ampm-sign-in-screen.tsx`<br>`auth/client-address-field.tsx`<br>`auth/client-code-step.tsx` | One code, sent to their mobile and their email. "Use my email instead" stays. "Remember this device" is a tick, off by default. |
| First sign-in, client | [AActivate](screens/pictures/AActivate.jpg) ([html](screens/html/AActivate.html))<br>[AmActivate](screens/pictures/AmActivate.jpg) ([html](screens/html/AmActivate.html)) | AUTH-02 | /activate | `auth/ampm-activate-screen.tsx` | The privacy notice and terms are accepted here or on the page `features/legal` shows. |
| Help with signing in | [AHelp](screens/pictures/AHelp.jpg) ([html](screens/html/AHelp.html))<br>[AmHelp](screens/pictures/AmHelp.jpg) ([html](screens/html/AmHelp.html)) | AUTH-04 | website /access-help | *web* `components/access-help` | On the website, with its bot check. Build it in step 14. |
| Demo home | [ADemo](screens/pictures/ADemo.jpg) ([html](screens/html/ADemo.html))<br>[AmDemo](screens/pictures/AmDemo.jpg) ([html](screens/html/AmDemo.html)) | DM-01 | /portal (demo account) | `demo/demo-home.tsx`<br>`demo/demo-offer.tsx` | Three places with one real hotel in each, guide prices, and a sample wedding to walk through. |
| Pay for hotel discovery | [APlans](screens/pictures/APlans.jpg) ([html](screens/html/APlans.html))<br>[AmPlans](screens/pictures/AmPlans.jpg) ([html](screens/html/AmPlans.html)) | CP-11 | /portal/plan | `portal/plan-offer.tsx`<br>`portal/plan-checkout.tsx` | The price comes from the plan in the API, never typed in the code (the price scan fails on it). |
| Your plan | [APlan](screens/pictures/APlan.jpg) ([html](screens/html/APlan.html))<br>[AmPlan](screens/pictures/AmPlan.jpg) ([html](screens/html/AmPlan.html)) | CP-11 | /portal/plan | `portal/plan-screen.tsx`<br>`portal/payment-history.tsx`<br>`portal/plan-agreements.tsx` |  |
| Plan ended | [AEnded](screens/pictures/AEnded.jpg) ([html](screens/html/AEnded.html))<br>[AmEnded](screens/pictures/AmEnded.jpg) ([html](screens/html/AmEnded.html)) | CP-11 | /portal (plan ended) | `portal/ended-view.tsx`<br>`portal/still-yours.tsx` | Saved hotels and enquiries stay readable. Say so first, then offer to renew. |
| Home, first visit | [AStart](screens/pictures/AStart.jpg) ([html](screens/html/AStart.html))<br>[AmStart](screens/pictures/AmStart.jpg) ([html](screens/html/AmStart.html)) | CP-11 | /portal (no plan yet) | `portal/activation-view.tsx` | `activation-garland.tsx` goes: the steps become the plain numbered list on the board. |
| Home, hotel client | [AHomeSub](screens/pictures/AHomeSub.jpg) ([html](screens/html/AHomeSub.html))<br>[AmHomeSub](screens/pictures/AmHomeSub.jpg) ([html](screens/html/AmHomeSub.html)) | CP-01 | /portal | `portal/subscriber-home.tsx`<br>`portal/venue-hero.tsx`<br>`portal/start-places.tsx` | The palace drawing behind the search becomes a photograph with the fade. |

## Getting in (team)

Step 3

| Screen | Boards: laptop, phone | Wireframe | Address | File | Note |
|---|---|---|---|---|---|
| Team sign-in | [ATeamLogin](screens/pictures/ATeamLogin.jpg) ([html](screens/html/ATeamLogin.html))<br>[AmTeamLogin](screens/pictures/AmTeamLogin.jpg) ([html](screens/html/AmTeamLogin.html)) | AUTH-01 | /sign-in (team) | `auth/staff-sign-in-screen.tsx`<br>`auth/staff-sign-in-forms.tsx` | Password, then the six digits from the code app. |
| Set up the code app | [AAuthenticator](screens/pictures/AAuthenticator.jpg) ([html](screens/html/AAuthenticator.html))<br>[AmAuthenticator](screens/pictures/AmAuthenticator.jpg) ([html](screens/html/AmAuthenticator.html)) | AUTH-05 | /activate (team) | `auth/ampm-activate-screen.tsx`<br>`auth/authenticator-forms.tsx` | The QR code stays dark on ivory, or phones cannot read it. |
| Forgot password | [AForgot](screens/pictures/AForgot.jpg) ([html](screens/html/AForgot.html))<br>[AmForgot](screens/pictures/AmForgot.jpg) ([html](screens/html/AmForgot.html)) | AUTH-03 | /forgot-password | `auth/forgot-password-screen.tsx` |  |
| New password | [ANewPassword](screens/pictures/ANewPassword.jpg) ([html](screens/html/ANewPassword.html))<br>[AmNewPassword](screens/pictures/AmNewPassword.jpg) ([html](screens/html/AmNewPassword.html)) | AUTH-03 | /reset-password | `auth/reset-password-screen.tsx` |  |

## Finding a hotel (client)

Step 4

| Screen | Boards: laptop, phone | Wireframe | Address | File | Note |
|---|---|---|---|---|---|
| All destinations | [ADests](screens/pictures/ADests.jpg) ([html](screens/html/ADests.html))<br>[AmDests](screens/pictures/AmDests.jpg) ([html](screens/html/AmDests.html)) | CP-02 | /hotels/destinations | `hotels/hotel-destinations-screen.tsx`<br>`hotels/destination-tile.tsx` |  |
| One destination | [ADest](screens/pictures/ADest.jpg) ([html](screens/html/ADest.html))<br>[AmDest](screens/pictures/AmDest.jpg) ([html](screens/html/AmDest.html)) | CP-03 | /hotels/destinations/[id] | `hotels/destination-screen.tsx`<br>`hotels/destination-desk.tsx`<br>`hotels/destination-phone.tsx` |  |
| Hotel catalogue | [AHotels](screens/pictures/AHotels.jpg) ([html](screens/html/AHotels.html))<br>[AmHotels](screens/pictures/AmHotels.jpg) ([html](screens/html/AmHotels.html)) | CP-04 | /hotels | `hotels/hotels-screen.tsx`<br>`hotels/hotel-filter-chips.tsx` | The day a rate was last checked stands beside the rate, always. |
| Hotel page | [AHotel](screens/pictures/AHotel.jpg) ([html](screens/html/AHotel.html))<br>[AmHotel](screens/pictures/AmHotel.jpg) ([html](screens/html/AmHotel.html)) | CP-05 | /hotels/[id] | `hotels/hotel-detail-screen.tsx`<br>`hotels/hotel-desk-page.tsx`<br>`hotels/hotel-gallery.tsx` | "Venues to scale" is drawn from each venue’s length and width. A venue without them shows its name and numbers, no drawing. |
| Saved hotels | [ASaved](screens/pictures/ASaved.jpg) ([html](screens/html/ASaved.html))<br>[AmSaved](screens/pictures/AmSaved.jpg) ([html](screens/html/AmSaved.html)) | CP-06 | /hotels/saved | `hotels/saved-hotels-screen.tsx` |  |
| Hotel comparison | [ACompare](screens/pictures/ACompare.jpg) ([html](screens/html/ACompare.html))<br>[AmCompare](screens/pictures/AmCompare.jpg) ([html](screens/html/AmCompare.html)) | CP-06 | /hotels/compare | `hotels/compare-screen.tsx`<br>`hotels/compare-desk.tsx`<br>`hotels/compare-phone.tsx` | Six lines on the board have no field yet: see GAPS.md. Leave them out. An old rate is grey and never wins the tick. |

## Asking and the proposal (client)

Step 5

| Screen | Boards: laptop, phone | Wireframe | Address | File | Note |
|---|---|---|---|---|---|
| Ask about your dates | [AAsk](screens/pictures/AAsk.jpg) ([html](screens/html/AAsk.html))<br>[AmAsk](screens/pictures/AmAsk.jpg) ([html](screens/html/AmAsk.html)) | CP-07 | /portal/requests/new | `consultancy/assistance-request-screen.tsx`<br>`consultancy/assistance-request-from-address.tsx` |  |
| My enquiries | [AEnquiries](screens/pictures/AEnquiries.jpg) ([html](screens/html/AEnquiries.html))<br>[AmEnquiries](screens/pictures/AmEnquiries.jpg) ([html](screens/html/AmEnquiries.html)) | CP-08, CP-09 | /portal/requests, /portal/requests/[id] | `consultancy/requests-list-screen.tsx`<br>`consultancy/request-detail-screen.tsx`<br>`consultancy/enquiry-detail.tsx` | The five steps (Asked, Hotel checking, Answer, Proposal, Your yes) come from the enquiry’s own status. |
| Proposal | [AProposal](screens/pictures/AProposal.jpg) ([html](screens/html/AProposal.html))<br>[AmProposal](screens/pictures/AmProposal.jpg) ([html](screens/html/AmProposal.html)) | CP-10 | /portal/proposals/[id] | `consultancy/proposal-screen.tsx`<br>`consultancy/proposal-price.tsx`<br>`consultancy/proposal-paper.tsx` | The bar and the lines run in the same order. AMPM’s own cost never reaches this page. |
| Before you say yes | [AAccept](screens/pictures/AAccept.jpg) ([html](screens/html/AAccept.html))<br>[AmAccept](screens/pictures/AmAccept.jpg) ([html](screens/html/AmAccept.html)) | CP-10 | /portal/proposals/[id]/accept | `consultancy/proposal-accept-screen.tsx`<br>`consultancy/proposal-accept-frame.tsx` | One yes from the family is enough. |
| Ask for changes | [AChanges](screens/pictures/AChanges.jpg) ([html](screens/html/AChanges.html))<br>[AmChanges](screens/pictures/AmChanges.jpg) ([html](screens/html/AmChanges.html)) | CP-10 | /portal/proposals/[id] | `consultancy/proposal-decision.tsx` | A sheet on the proposal page, not a new address. |
| An earlier version | [AOldVersion](screens/pictures/AOldVersion.jpg) ([html](screens/html/AOldVersion.html))<br>[AmOldVersion](screens/pictures/AmOldVersion.jpg) ([html](screens/html/AmOldVersion.html)) | CP-10 | /portal/proposals/[id] | `consultancy/proposal-versions.tsx` | Read only, with a way back to the newest. |

## After the yes (client)

Step 5

| Screen | Boards: laptop, phone | Wireframe | Address | File | Note |
|---|---|---|---|---|---|
| The booking, step by step | [ABooking](screens/pictures/ABooking.jpg) ([html](screens/html/ABooking.html))<br>[AmBooking](screens/pictures/AmBooking.jpg) ([html](screens/html/AmBooking.html)) | CP-10 | /portal/requests/[id] (after a yes) | `consultancy/request-progress.tsx`<br>`consultancy/request-detail-screen.tsx` | The seven steps are the API’s booking milestones, already read by `useBookingMilestones`. Each needs its day and whose it is (`CLIENT_BOOKING_STEPS`). Amounts show only when `consultancy.milestone_amounts_visible` is on: open question 1. |
| Booked | [ABooked](screens/pictures/ABooked.jpg) ([html](screens/html/ABooked.html))<br>[AmBooked](screens/pictures/AmBooked.jpg) ([html](screens/html/AmBooked.html)) | CP-10 | /portal/requests/[id] (every step done) | `consultancy/request-progress.tsx`<br>`consultancy/request-detail-screen.tsx` |  |

## Contract, deposit and room list (client)

Step 17

| Screen | Boards: laptop, phone | Wireframe | Address | File | Note |
|---|---|---|---|---|---|
| The contract | [AContract](screens/pictures/AContract.jpg) ([html](screens/html/AContract.html))<br>[AmContract](screens/pictures/AmContract.jpg) ([html](screens/html/AmContract.html)) | CP-10 | no address yet | new | The API keeps the signed contract for the team only. Waits for open question 1. |
| Pay the deposit | [ADeposit](screens/pictures/ADeposit.jpg) ([html](screens/html/ADeposit.html))<br>[AmDeposit](screens/pictures/AmDeposit.jpg) ([html](screens/html/AmDeposit.html)) | CP-10 | no address yet | new | Payments are recorded by the team, not taken online. Waits for open question 1. |
| Room list | [ARoomList](screens/pictures/ARoomList.jpg) ([html](screens/html/ARoomList.html))<br>[AmRoomList](screens/pictures/AmRoomList.jpg) ([html](screens/html/AmRoomList.html)) | CP-32 | no address yet | new | For a client who only books a hotel. A wedding’s rooms come from the guest list. |

## The family’s wedding (client)

Step 6

| Screen | Boards: laptop, phone | Wireframe | Address | File | Note |
|---|---|---|---|---|---|
| Home, my wedding | [APortal](screens/pictures/APortal.jpg) ([html](screens/html/APortal.html))<br>[AmPortal](screens/pictures/AmPortal.jpg) ([html](screens/html/AmPortal.html)) | CP-20 | /portal (wedding) | `portal/portal-screen.tsx`<br>`portal/appointed-view.tsx` | The venue plan is a drawing of this hotel. Where there is none, use the list of functions: see GAPS.md. |
| The wedding and its people | [AWedAbout](screens/pictures/AWedAbout.jpg) ([html](screens/html/AWedAbout.html))<br>[AmWedAbout](screens/pictures/AmWedAbout.jpg) ([html](screens/html/AmWedAbout.html)) | CP-21 | /portal/wedding/about, /portal/wedding/details | `own-weddings/about-wedding.tsx`<br>`portal/wedding-details-screen.tsx` |  |
| All functions | [AFunctions](screens/pictures/AFunctions.jpg) ([html](screens/html/AFunctions.html))<br>[AmFunctions](screens/pictures/AmFunctions.jpg) ([html](screens/html/AmFunctions.html)) | CP-22 | /portal/wedding | `own-weddings/family-programme.tsx`<br>`own-weddings/function-tiles.tsx` |  |
| One function | [AFunction](screens/pictures/AFunction.jpg) ([html](screens/html/AFunction.html))<br>[AmFunction](screens/pictures/AmFunction.jpg) ([html](screens/html/AmFunction.html)) | CP-23 | /portal/wedding/functions/[functionId] | `own-weddings/family-function-screen.tsx`<br>`own-weddings/family-function-details.tsx` |  |
| Approvals | [AApprovals](screens/pictures/AApprovals.jpg) ([html](screens/html/AApprovals.html))<br>[AmApprovals](screens/pictures/AmApprovals.jpg) ([html](screens/html/AmApprovals.html)) | CP-35 | /portal/approvals, /portal/approvals/decided | `portal/approvals-tab.tsx` | One yes is enough, from either side, and the other person is told. |
| Designs | [ADesigns](screens/pictures/ADesigns.jpg) ([html](screens/html/ADesigns.html))<br>[AmDesigns](screens/pictures/AmDesigns.jpg) ([html](screens/html/AmDesigns.html)) | CP-28, CP-29 | /portal/wedding/designs, /portal/wedding/designs/[designId] | `family-designs/family-designs.tsx`<br>`family-designs/family-design-screen.tsx`<br>`family-designs/design-answers.tsx` |  |
| Choose a vendor | [AVendors2](screens/pictures/AVendors2.jpg) ([html](screens/html/AVendors2.html))<br>[AmVendors2](screens/pictures/AmVendors2.jpg) ([html](screens/html/AmVendors2.html)) | CP-26 | /portal/wedding/vendors, /portal/wedding/vendors/choose | `family-vendors/family-vendors.tsx`<br>`family-vendors/choose-vendor-screen.tsx`<br>`family-vendors/compare-vendors.tsx` |  |
| A vendor’s proposal | [AVendorOffer](screens/pictures/AVendorOffer.jpg) ([html](screens/html/AVendorOffer.html))<br>[AmVendorOffer](screens/pictures/AmVendorOffer.jpg) ([html](screens/html/AmVendorOffer.html)) | CP-27 | /portal/wedding/vendors/[optionId] | `family-vendors/family-vendor-screen.tsx`<br>`family-vendors/price-answers.tsx` | Never shows AMPM’s margin or what the vendor charges AMPM. |
| Menu to approve | [AMenu](screens/pictures/AMenu.jpg) ([html](screens/html/AMenu.html))<br>[AmMenu](screens/pictures/AmMenu.jpg) ([html](screens/html/AmMenu.html)) | CP-34 | /portal/wedding/menus, /portal/wedding/menus/[menuId] | `family-menus/family-menus.tsx`<br>`family-menus/family-menu-screen.tsx`<br>`family-menus/menu-answers.tsx` | `FoodMark` keeps its two colours: it is a legal mark, not decoration. |
| Invitations | [AInvites](screens/pictures/AInvites.jpg) ([html](screens/html/AInvites.html))<br>[AmInvites](screens/pictures/AmInvites.jpg) ([html](screens/html/AmInvites.html)) | CP-30 | /portal/wedding/invitations, /portal/wedding/invitations/[invitationId] | `family-invitations/family-invitations.tsx`<br>`family-invitations/family-invitation-screen.tsx` | The couple’s own artwork is shown as it is, on ivory. |
| The family’s budget | [ABudget](screens/pictures/ABudget.jpg) ([html](screens/html/ABudget.html))<br>[AmBudget](screens/pictures/AmBudget.jpg) ([html](screens/html/AmBudget.html)) | CP-24 | /portal/wedding/budget | `own-weddings/family-budget.tsx`<br>`own-weddings/money-overview.tsx` | The budget as rooms: each area is the planned amount. Always with the table under it. |
| One part of the budget | [ABudgetLine](screens/pictures/ABudgetLine.jpg) ([html](screens/html/ABudgetLine.html))<br>[AmBudgetLine](screens/pictures/AmBudgetLine.jpg) ([html](screens/html/AmBudgetLine.html)) | CP-24 | /portal/wedding/budget/[lineId] | `own-weddings/family-budget-line-screen.tsx`<br>`own-weddings/budget-answers.tsx` |  |
| Pay an invoice | [APayment](screens/pictures/APayment.jpg) ([html](screens/html/APayment.html))<br>[AmPayment](screens/pictures/AmPayment.jpg) ([html](screens/html/AmPayment.html)) | CP-25 | /portal/wedding/payments/[milestoneId] | `own-weddings/family-payment-screen.tsx`<br>`own-weddings/family-payment-parts.tsx` |  |
| The family’s guest list | [AGuestList](screens/pictures/AGuestList.jpg) ([html](screens/html/AGuestList.html))<br>[AmGuestList](screens/pictures/AmGuestList.jpg) ([html](screens/html/AmGuestList.html)) | CP-31, CP-33 | /portal/wedding/guests | `family-guests/family-guests.tsx`<br>`family-guests/household-part.tsx` |  |
| One household | [AHousehold](screens/pictures/AHousehold.jpg) ([html](screens/html/AHousehold.html))<br>[AmHousehold](screens/pictures/AmHousehold.jpg) ([html](screens/html/AmHousehold.html)) | CP-32 | /portal/wedding/guests (a household open) | `family-guests/household-part.tsx`<br>`family-guests/household-rooms.tsx`<br>`family-guests/household-travel.tsx` | The family never sees allergies, needs or ID papers. |
| Requests | [ARequests](screens/pictures/ARequests.jpg) ([html](screens/html/ARequests.html))<br>[AmRequests](screens/pictures/AmRequests.jpg) ([html](screens/html/AmRequests.html)) | CP-36 | /portal/wedding/requests, /portal/wedding/requests/new | `requests/requests-screen.tsx`<br>`requests/new-request-screen.tsx` |  |
| One request | [ARequest](screens/pictures/ARequest.jpg) ([html](screens/html/ARequest.html))<br>[AmRequest](screens/pictures/AmRequest.jpg) ([html](screens/html/AmRequest.html)) | CP-37 | /portal/wedding/requests/[requestId] | `requests/request-screen.tsx`<br>`requests/request-thread.tsx` |  |
| Files | [AFiles](screens/pictures/AFiles.jpg) ([html](screens/html/AFiles.html))<br>[AmFiles](screens/pictures/AmFiles.jpg) ([html](screens/html/AmFiles.html)) | CP-38 | /portal/wedding/files | `family-files/family-files.tsx`<br>`family-files/family-file-list.tsx` |  |
| Messages | [AMessages](screens/pictures/AMessages.jpg) ([html](screens/html/AMessages.html))<br>[AmMessages](screens/pictures/AmMessages.jpg) ([html](screens/html/AmMessages.html)) | CP-42 | /portal/chat, /portal/chat/[id], /portal/chat/new | `chat/chat-list-screen.tsx`<br>`chat/chat-thread-screen.tsx`<br>`chat/new-conversation-screen.tsx` | Their own words brown at the right, AMPM’s on a panel at the left. |
| Notifications | [AAlerts](screens/pictures/AAlerts.jpg) ([html](screens/html/AAlerts.html))<br>[AmAlerts](screens/pictures/AmAlerts.jpg) ([html](screens/html/AmAlerts.html)) | CP-39 | /account/notifications, /account/notification-preferences | `notifications/notifications-screen.tsx`<br>`notifications/notification-preferences-screen.tsx` | The team opens the same address with the Inbox board. |
| Feedback | [AFeedback](screens/pictures/AFeedback.jpg) ([html](screens/html/AFeedback.html))<br>[AmFeedback](screens/pictures/AmFeedback.jpg) ([html](screens/html/AmFeedback.html)) | CP-40 | /portal (after the wedding) | `after-wedding/feedback-part.tsx` |  |
| After the wedding | [AWedClosed](screens/pictures/AWedClosed.jpg) ([html](screens/html/AWedClosed.html))<br>[AmWedClosed](screens/pictures/AmWedClosed.jpg) ([html](screens/html/AmWedClosed.html)) | CP-41 | /portal (closed wedding) | `after-wedding/after-home.tsx`<br>`after-wedding/after-hero.tsx` | They read it for 3 months from the day it is closed, not from the wedding day. |

## Team home, leads and clients

Step 7

| Screen | Boards: laptop, phone | Wireframe | Address | File | Note |
|---|---|---|---|---|---|
| Home | [ADashboard](screens/pictures/ADashboard.jpg) ([html](screens/html/ADashboard.html))<br>[AmDashboard](screens/pictures/AmDashboard.jpg) ([html](screens/html/AmDashboard.html)) | TW-01 | /home | `dashboard/dashboard-screen.tsx`<br>`dashboard/team-home.tsx`<br>`dashboard/first-things.tsx` | A figure stays at nought, so the line keeps its shape. The first thing to do is the ivory card. |
| Calendar | [ACalendar](screens/pictures/ACalendar.jpg) ([html](screens/html/ACalendar.html))<br>[AmCalendar](screens/pictures/AmCalendar.jpg) ([html](screens/html/AmCalendar.html)) | TW-02 | /home/calendar | `calendar/calendar-screen.tsx`<br>`calendar/month-grid.tsx`<br>`calendar/week-list.tsx` |  |
| Notifications | [AInbox](screens/pictures/AInbox.jpg) ([html](screens/html/AInbox.html))<br>[AmInbox](screens/pictures/AmInbox.jpg) ([html](screens/html/AmInbox.html)) | CP-39 | /inbox, /account/notifications | `inbox/inbox-screen.tsx`<br>`notifications/notifications-screen.tsx` |  |
| Client chats | [AConsole](screens/pictures/AConsole.jpg) ([html](screens/html/AConsole.html))<br>[AmConsole](screens/pictures/AmConsole.jpg) ([html](screens/html/AmConsole.html)) | TW-98 | /chat, /chat/[id] | `chat-console/chat-console-screen.tsx`<br>`chat-console/console-conversation.tsx`<br>`chat-console/console-queue.tsx` |  |
| Leads | [ALeads](screens/pictures/ALeads.jpg) ([html](screens/html/ALeads.html))<br>[AmLeads](screens/pictures/AmLeads.jpg) ([html](screens/html/AmLeads.html)) | TW-10 | /leads | `sales/leads-screen.tsx`<br>`sales/leads-board.tsx`<br>`sales/leads-table.tsx` | A card can be moved from a list as well as dragged. |
| One lead | [ALead](screens/pictures/ALead.jpg) ([html](screens/html/ALead.html))<br>[AmLead](screens/pictures/AmLead.jpg) ([html](screens/html/AmLead.html)) | TW-11 | /leads/[id] | `sales/lead-detail-screen.tsx`<br>`sales/lead-detail-body.tsx` |  |
| Clients | [AClients](screens/pictures/AClients.jpg) ([html](screens/html/AClients.html))<br>[AmClients](screens/pictures/AmClients.jpg) ([html](screens/html/AmClients.html)) | TW-12 | /leads/accounts | `accounts/accounts-list-screen.tsx`<br>`accounts/accounts-table.tsx` |  |
| One client | [AClient](screens/pictures/AClient.jpg) ([html](screens/html/AClient.html))<br>[AmClient](screens/pictures/AmClient.jpg) ([html](screens/html/AmClient.html)) | TW-13 | /leads/accounts/[accountId] | `accounts/account-detail-screen.tsx`<br>`accounts/account-detail-content.tsx` |  |
| A client’s plan | [AClientPlan](screens/pictures/AClientPlan.jpg) ([html](screens/html/AClientPlan.html))<br>[AmClientPlan](screens/pictures/AmClientPlan.jpg) ([html](screens/html/AmClientPlan.html)) | TW-14 | /leads/subscriptions/[subscriptionId] | `subscriptions/subscription-detail-screen.tsx`<br>`subscriptions/subscription-facts.tsx` |  |
| New agreement | [AAgreement](screens/pictures/AAgreement.jpg) ([html](screens/html/AAgreement.html))<br>[AmAgreement](screens/pictures/AmAgreement.jpg) ([html](screens/html/AmAgreement.html)) | TW-15 | /leads/accounts/[accountId] | `accounts/account-agreements.tsx` | A form on the account’s page, not a new address. |
| Hotel requests | [ARequestQueue](screens/pictures/ARequestQueue.jpg) ([html](screens/html/ARequestQueue.html))<br>[AmRequestQueue](screens/pictures/AmRequestQueue.jpg) ([html](screens/html/AmRequestQueue.html)) | TW-26 | /enquiries | `consultancy-admin/enquiries-list-screen.tsx`<br>`consultancy-admin/enquiries-split.tsx` |  |
| One hotel request | [ARequestTeam](screens/pictures/ARequestTeam.jpg) ([html](screens/html/ARequestTeam.html))<br>[AmRequestTeam](screens/pictures/AmRequestTeam.jpg) ([html](screens/html/AmRequestTeam.html)) | TW-27 | /enquiries/[id] | `consultancy-admin/enquiry-detail-screen.tsx`<br>`consultancy-admin/enquiry-answer.tsx` |  |
| Write a proposal | [AProposalEdit](screens/pictures/AProposalEdit.jpg) ([html](screens/html/AProposalEdit.html))<br>[AmProposalEdit](screens/pictures/AmProposalEdit.jpg) ([html](screens/html/AmProposalEdit.html)) | TW-28 | /enquiries/[id]/proposal | `consultancy-admin/proposal-editor-screen.tsx` | Our cost and margin sit in `InternalPanel`, with the lock. |

## Hotels and rates (team)

Step 8

| Screen | Boards: laptop, phone | Wireframe | Address | File | Note |
|---|---|---|---|---|---|
| Hotels | [AHotelsTeam](screens/pictures/AHotelsTeam.jpg) ([html](screens/html/AHotelsTeam.html))<br>[AmHotelsTeam](screens/pictures/AmHotelsTeam.jpg) ([html](screens/html/AmHotelsTeam.html)) | TW-21 | /hotels-admin | `hotels-admin/hotels-list-screen.tsx` |  |
| Edit a hotel | [AHotelEdit](screens/pictures/AHotelEdit.jpg) ([html](screens/html/AHotelEdit.html))<br>[AmHotelEdit](screens/pictures/AmHotelEdit.jpg) ([html](screens/html/AmHotelEdit.html)) | TW-22 | /hotels-admin/[hotelId] and its tabs | `hotels-admin/hotel-profile-screen.tsx`<br>`hotels-admin/hotel-details-screen.tsx`<br>`hotels-admin/hotel-media-screen.tsx`<br>`hotels-admin/hotel-documents-screen.tsx`<br>`hotels-admin/hotel-references-screen.tsx` | One board stands for every tab. |
| A hotel’s rates | [ARateCard](screens/pictures/ARateCard.jpg) ([html](screens/html/ARateCard.html))<br>[AmRateCard](screens/pictures/AmRateCard.jpg) ([html](screens/html/AmRateCard.html)) | TW-23 | /hotels-admin/[hotelId]/rates | `hotels-admin/hotel-rates-screen.tsx` | A rate is old after 90 days. Our cost only in the dashed panel. |
| Rates to check | [AChecks](screens/pictures/AChecks.jpg) ([html](screens/html/AChecks.html))<br>[AmChecks](screens/pictures/AmChecks.jpg) ([html](screens/html/AmChecks.html)) | TW-24 | /hotels-admin/verifications | `hotels-admin/verification-queue-screen.tsx` | Asked 30 days before a rate turns old. |
| Import hotels | [AImport](screens/pictures/AImport.jpg) ([html](screens/html/AImport.html))<br>[AmImport](screens/pictures/AmImport.jpg) ([html](screens/html/AmImport.html)) | TW-25 | /hotels-admin/import | `hotels-admin/hotel-import-screen.tsx`<br>`hotels-admin/hotel-import-result.tsx` |  |
| Places | [APlacesTeam](screens/pictures/APlacesTeam.jpg) ([html](screens/html/APlacesTeam.html))<br>[AmPlacesTeam](screens/pictures/AmPlacesTeam.jpg) ([html](screens/html/AmPlacesTeam.html)) | TW-20 | /hotels-admin/destinations | `hotels-admin/destinations-screen.tsx` |  |

## Running a wedding (team)

Step 9

| Screen | Boards: laptop, phone | Wireframe | Address | File | Note |
|---|---|---|---|---|---|
| Weddings | [AWedList](screens/pictures/AWedList.jpg) ([html](screens/html/AWedList.html))<br>[AmWedList](screens/pictures/AmWedList.jpg) ([html](screens/html/AmWedList.html)) | TW-30 | /weddings | `weddings/weddings-list-screen.tsx` |  |
| Start a wedding | [AWedNew](screens/pictures/AWedNew.jpg) ([html](screens/html/AWedNew.html))<br>[AmWedNew](screens/pictures/AmWedNew.jpg) ([html](screens/html/AmWedNew.html)) | TW-31 | /weddings/new, /weddings/[projectId]/edit | `weddings/wedding-form-screen.tsx` | "How many must say yes" starts at one. |
| Wedding workspace | [AWedding](screens/pictures/AWedding.jpg) ([html](screens/html/AWedding.html))<br>[AmWedding](screens/pictures/AmWedding.jpg) ([html](screens/html/AmWedding.html)) | TW-32 | /weddings/[projectId] | `weddings/wedding-screen.tsx`<br>`weddings/wedding-page-list.tsx` | The board shows section tabs across the top. The app’s own list of pages at the left may stay: same names, same order as `wedding-page-list.tsx`. |
| People and settings | [AWedPeople](screens/pictures/AWedPeople.jpg) ([html](screens/html/AWedPeople.html))<br>[AmWedPeople](screens/pictures/AmWedPeople.jpg) ([html](screens/html/AmWedPeople.html)) | TW-33 | /weddings/[projectId]/people | `weddings/wedding-screen.tsx` |  |
| Functions | [AFuncsTeam](screens/pictures/AFuncsTeam.jpg) ([html](screens/html/AFuncsTeam.html))<br>[AmFuncsTeam](screens/pictures/AmFuncsTeam.jpg) ([html](screens/html/AmFuncsTeam.html)) | TW-34 | /weddings/[projectId]/functions | `wedding-functions/wedding-functions.tsx`<br>`wedding-functions/wedding-days.tsx` |  |
| One function | [AFuncTeam](screens/pictures/AFuncTeam.jpg) ([html](screens/html/AFuncTeam.html))<br>[AmFuncTeam](screens/pictures/AmFuncTeam.jpg) ([html](screens/html/AmFuncTeam.html)) | TW-35 | /weddings/[projectId]/functions/[functionId] | `wedding-functions/function-screen.tsx`<br>`wedding-functions/function-details.tsx` | Function colours go. The name says which it is. |
| Menu | [AMenuTeam](screens/pictures/AMenuTeam.jpg) ([html](screens/html/AMenuTeam.html))<br>[AmMenuTeam](screens/pictures/AmMenuTeam.jpg) ([html](screens/html/AmMenuTeam.html)) | CP-34 | /weddings/[projectId]/menus, /weddings/[projectId]/menus/[menuId] | `wedding-menus/wedding-menus.tsx`<br>`wedding-menus/menu-screen.tsx` |  |
| A design | [ADesignTeam](screens/pictures/ADesignTeam.jpg) ([html](screens/html/ADesignTeam.html))<br>[AmDesignTeam](screens/pictures/AmDesignTeam.jpg) ([html](screens/html/AmDesignTeam.html)) | TW-40 | /weddings/[projectId]/designs, /weddings/[projectId]/designs/[designId] | `wedding-designs/wedding-designs.tsx`<br>`wedding-designs/design-screen.tsx` |  |
| Client requests | [AReqTeam](screens/pictures/AReqTeam.jpg) ([html](screens/html/AReqTeam.html))<br>[AmReqTeam](screens/pictures/AmReqTeam.jpg) ([html](screens/html/AmReqTeam.html)) | TW-42 | /weddings/[projectId]/requests, /weddings/requests, /weddings/requests/[requestId] | `wedding-requests/wedding-requests.tsx`<br>`wedding-requests/team-requests-screen.tsx`<br>`wedding-requests/team-request-screen.tsx` |  |
| Approvals | [AApprTeam](screens/pictures/AApprTeam.jpg) ([html](screens/html/AApprTeam.html))<br>[AmApprTeam](screens/pictures/AmApprTeam.jpg) ([html](screens/html/AmApprTeam.html)) | TW-43 | /weddings/[projectId]/approvals | `wedding-approvals/wedding-approvals.tsx`<br>`wedding-approvals/tracker-table.tsx` | Answers within 7 days, reminded 2 days before. One yes is enough. |
| Files | [AFilesTeam](screens/pictures/AFilesTeam.jpg) ([html](screens/html/AFilesTeam.html))<br>[AmFilesTeam](screens/pictures/AmFilesTeam.jpg) ([html](screens/html/AmFilesTeam.html)) | TW-44 | /weddings/[projectId]/files | `wedding-files/wedding-files.tsx`<br>`wedding-files/files-list.tsx` |  |
| Closing a wedding | [AClosing](screens/pictures/AClosing.jpg) ([html](screens/html/AClosing.html))<br>[AmClosing](screens/pictures/AmClosing.jpg) ([html](screens/html/AmClosing.html)) | TW-45 | /weddings/[projectId]/closing | `closing/closing-page.tsx` |  |

## Guests, rooms and travel (team)

Step 10

| Screen | Boards: laptop, phone | Wireframe | Address | File | Note |
|---|---|---|---|---|---|
| Guests and RSVP | [AGuests](screens/pictures/AGuests.jpg) ([html](screens/html/AGuests.html))<br>[AmGuests](screens/pictures/AmGuests.jpg) ([html](screens/html/AmGuests.html)) | TW-50 | /guests | `guests/guests-list-screen.tsx`<br>`guests/guests-table.tsx` |  |
| Guest answers | [AAnswers](screens/pictures/AAnswers.jpg) ([html](screens/html/AAnswers.html))<br>[AmAnswers](screens/pictures/AmAnswers.jpg) ([html](screens/html/AmAnswers.html)) | TW-52 | /guests/headcount | `guests/headcount-screen.tsx`<br>`given-numbers` | An answer changed here is saved as told to us on the phone, with the name of who changed it. "What the hotel was told" keeps every number given and its day. |
| A household | [AHouseTeam](screens/pictures/AHouseTeam.jpg) ([html](screens/html/AHouseTeam.html))<br>[AmHouseTeam](screens/pictures/AmHouseTeam.jpg) ([html](screens/html/AmHouseTeam.html)) | TW-51 | /guests/[projectId]/[householdId], …/edit, /guests/new | `guests/household-screen.tsx`<br>`guests/household-form-screen.tsx` | Allergies, needs and ID papers in the locked box, for the roles that may see them. |
| Import guests | [AGuestImport](screens/pictures/AGuestImport.jpg) ([html](screens/html/AGuestImport.html))<br>[AmGuestImport](screens/pictures/AmGuestImport.jpg) ([html](screens/html/AmGuestImport.html)) | TW-58 | /guests/import | `guests/guest-import-screen.tsx` |  |
| Send the invitations | [ASendInvites](screens/pictures/ASendInvites.jpg) ([html](screens/html/ASendInvites.html))<br>[AmSendInvites](screens/pictures/AmSendInvites.jpg) ([html](screens/html/AmSendInvites.html)) | TW-41 | /weddings/[projectId]/invitations, …/[invitationId], …/send, …/sent/[batchId] | `wedding-invitations/wedding-invitations.tsx`<br>`wedding-invitations/invitation-screen.tsx`<br>`guest-messages/send-invitation-screen.tsx`<br>`guest-messages/sent-batch-screen.tsx` |  |
| Invitation links | [ALinks](screens/pictures/ALinks.jpg) ([html](screens/html/ALinks.html))<br>[AmLinks](screens/pictures/AmLinks.jpg) ([html](screens/html/AmLinks.html)) | TW-54 | /guests/links | `guest-links/guest-links-screen.tsx` |  |
| Guest calls | [ACalls](screens/pictures/ACalls.jpg) ([html](screens/html/ACalls.html))<br>[AmCalls](screens/pictures/AmCalls.jpg) ([html](screens/html/AmCalls.html)) | TW-53 | /guests/links?show=calls | `guest-calls/calls-queue.tsx`<br>`guest-calls/home-call.tsx` | Reminders 7 days apart, twice, then a call after 2 days. |
| Guests asking for help | [AGuestHelp](screens/pictures/AGuestHelp.jpg) ([html](screens/html/AGuestHelp.html))<br>[AmGuestHelp](screens/pictures/AmGuestHelp.jpg) ([html](screens/html/AmGuestHelp.html)) | TW-57 | /guests/help, /guests/help/[projectId]/[helpId] | `guest-help/guest-help-screen.tsx`<br>`guest-help/guest-help-item-screen.tsx` |  |
| Rooms | [ARooming](screens/pictures/ARooming.jpg) ([html](screens/html/ARooming.html))<br>[AmRooming](screens/pictures/AmRooming.jpg) ([html](screens/html/AmRooming.html)) | TW-55 | /guests/rooms, /weddings/[projectId]/rooms | `rooming/rooming-screen.tsx`<br>`rooming/rooming-board.tsx`<br>`wedding-rooms/wedding-rooms.tsx` | Everything that can be dragged can be tapped and chosen from a list. |
| Arrivals and cars | [ATravel](screens/pictures/ATravel.jpg) ([html](screens/html/ATravel.html))<br>[AmTravel](screens/pictures/AmTravel.jpg) ([html](screens/html/AmTravel.html)) | TW-56 | /guests/travel, /guests/arrivals, /guests/departures | `travel/travel-screen.tsx`<br>`arrivals/arrivals-screen.tsx`<br>`departures/departures-screen.tsx` |  |
| Check-in at the hotel | [ACheckIn](screens/pictures/ACheckIn.jpg) ([html](screens/html/ACheckIn.html))<br>[AmCheckIn](screens/pictures/AmCheckIn.jpg) ([html](screens/html/AmCheckIn.html)) | TW-55 | /guests/rooms, /guests/find | `rooming/room-check-in-sheet.tsx`<br>`rooming/home-rooms.tsx`<br>`find-guest/find-guest-screen.tsx` | ID papers are opened one at a time and never kept on the phone. |

## Vendors and money (team)

Step 11

| Screen | Boards: laptop, phone | Wireframe | Address | File | Note |
|---|---|---|---|---|---|
| All vendors | [AVendorList](screens/pictures/AVendorList.jpg) ([html](screens/html/AVendorList.html))<br>[AmVendorList](screens/pictures/AmVendorList.jpg) ([html](screens/html/AmVendorList.html)) | TW-60 | /vendors, /vendors/categories | `vendors/vendors-list-screen.tsx`<br>`vendors/vendor-categories-screen.tsx` |  |
| Edit a vendor | [AVendorEdit](screens/pictures/AVendorEdit.jpg) ([html](screens/html/AVendorEdit.html))<br>[AmVendorEdit](screens/pictures/AmVendorEdit.jpg) ([html](screens/html/AmVendorEdit.html)) | TW-61 | /vendors/[vendorId] and its pages, /vendors/new | `vendors/vendor-screen.tsx`<br>`vendors/vendor-form-screen.tsx`<br>`vendors/vendor-photos-screen.tsx` |  |
| One wedding’s vendors | [AVendors](screens/pictures/AVendors.jpg) ([html](screens/html/AVendors.html))<br>[AmVendors](screens/pictures/AmVendors.jpg) ([html](screens/html/AmVendors.html)) | TW-38 | /weddings/[projectId]/vendors | `wedding-vendors/wedding-vendors.tsx` |  |
| Write a vendor proposal | [AOfferEdit](screens/pictures/AOfferEdit.jpg) ([html](screens/html/AOfferEdit.html))<br>[AmOfferEdit](screens/pictures/AmOfferEdit.jpg) ([html](screens/html/AmOfferEdit.html)) | TW-39 | /weddings/[projectId]/vendors/[optionId] | `wedding-vendors/vendor-option-screen.tsx`<br>`wedding-vendors/option-page.tsx` |  |
| Contracts and quotes | [AContracts](screens/pictures/AContracts.jpg) ([html](screens/html/AContracts.html))<br>[AmContracts](screens/pictures/AmContracts.jpg) ([html](screens/html/AmContracts.html)) | TW-62, TW-63 | /weddings/[projectId]/contracts, …/[contractId] | `wedding-contracts/wedding-contracts.tsx`<br>`wedding-contracts/contract-screen.tsx` | Signed 30 days before the wedding: AMPM still has to confirm the 30. |
| Budget and accounts | [AFinance](screens/pictures/AFinance.jpg) ([html](screens/html/AFinance.html))<br>[AmFinance](screens/pictures/AmFinance.jpg) ([html](screens/html/AmFinance.html)) | TW-36 | /weddings/[projectId]/budget, /finance/weddings | `wedding-budget/wedding-budget.tsx`<br>`wedding-budget/budget-table.tsx` | The budget as rooms, with the table under it. Cost, spent and margin stay behind the lock. |
| A budget line | [ALineTeam](screens/pictures/ALineTeam.jpg) ([html](screens/html/ALineTeam.html))<br>[AmLineTeam](screens/pictures/AmLineTeam.jpg) ([html](screens/html/AmLineTeam.html)) | TW-37 | /weddings/[projectId]/budget/[lineId] | `wedding-budget/budget-line-screen.tsx` |  |
| Invoices and bills | [AInvoices](screens/pictures/AInvoices.jpg) ([html](screens/html/AInvoices.html))<br>[AmInvoices](screens/pictures/AmInvoices.jpg) ([html](screens/html/AmInvoices.html)) | TW-81 | /weddings/[projectId]/payments/[milestoneId], /weddings/[projectId]/bills/[billId] | `wedding-payments/milestone-screen.tsx`<br>`wedding-payments/bill-screen.tsx` | Payment reminders: 3 days before, then every 7 days, three times. |
| Final account | [AFinal](screens/pictures/AFinal.jpg) ([html](screens/html/AFinal.html))<br>[AmFinal](screens/pictures/AmFinal.jpg) ([html](screens/html/AmFinal.html)) | TW-84 | /weddings/[projectId]/closing | `closing/final-account-panel.tsx` |  |
| Payments | [ALedger](screens/pictures/ALedger.jpg) ([html](screens/html/ALedger.html))<br>[AmLedger](screens/pictures/AmLedger.jpg) ([html](screens/html/AmLedger.html)) | TW-80 | /finance, /finance/reconciliation | `finance/finance-screen.tsx`<br>`finance/reconciliation-screen.tsx` |  |
| What’s due | [ADue](screens/pictures/ADue.jpg) ([html](screens/html/ADue.html))<br>[AmDue](screens/pictures/AmDue.jpg) ([html](screens/html/AmDue.html)) | TW-82 | /finance/weddings, /weddings/[projectId]/payments | `wedding-payments/owed-screen.tsx`<br>`wedding-payments/wedding-payments.tsx` |  |
| Reports | [AReports](screens/pictures/AReports.jpg) ([html](screens/html/AReports.html))<br>[AmReports](screens/pictures/AmReports.jpg) ([html](screens/html/AmReports.html)) | TW-83 | /finance/reports, /finance/reports/[report], /leads/funnel | `reports/reports-screen.tsx`<br>`reports/report-screen.tsx`<br>`sales/lead-funnel-screen.tsx` |  |

## Event days (team)

Step 12

| Screen | Boards: laptop, phone | Wireframe | Address | File | Note |
|---|---|---|---|---|---|
| Tasks and run of show | [ATasks](screens/pictures/ATasks.jpg) ([html](screens/html/ATasks.html))<br>[AmTasks](screens/pictures/AmTasks.jpg) ([html](screens/html/AmTasks.html)) | TW-70, TW-73 | /tasks, /weddings/[projectId]/run-of-show | `tasks/tasks-screen.tsx`<br>`run-of-show/run-of-show-page.tsx` | Two addresses share this board: the tasks, and the wedding’s running order. |
| One task | [ATaskOne](screens/pictures/ATaskOne.jpg) ([html](screens/html/ATaskOne.html))<br>[AmTaskOne](screens/pictures/AmTaskOne.jpg) ([html](screens/html/AmTaskOne.html)) | TW-71 | /tasks/[taskId] | `tasks/task-screen.tsx` |  |
| Checks | [AReady](screens/pictures/AReady.jpg) ([html](screens/html/AReady.html))<br>[AmReady](screens/pictures/AmReady.jpg) ([html](screens/html/AmReady.html)) | TW-74 | /weddings/[projectId]/readiness | `wedding-readiness/wedding-readiness-page.tsx` |  |
| Artists and stage | [AProduction](screens/pictures/AProduction.jpg) ([html](screens/html/AProduction.html))<br>[AmProduction](screens/pictures/AmProduction.jpg) ([html](screens/html/AmProduction.html)) | TW-64 | /weddings/[projectId]/production | `wedding-production/wedding-production-page.tsx` |  |
| Staff roster | [ARoster](screens/pictures/ARoster.jpg) ([html](screens/html/ARoster.html))<br>[AmRoster](screens/pictures/AmRoster.jpg) ([html](screens/html/AmRoster.html)) | TW-72 | /weddings/[projectId]/roster | `roster/roster-page.tsx` | The longest day is 12 hours. |
| On the day | [ALive](screens/pictures/ALive.jpg) ([html](screens/html/ALive.html))<br>[AmLive](screens/pictures/AmLive.jpg) ([html](screens/html/AmLive.html)) | TW-76 | /weddings/[projectId]/today | `day-console/day-console-page.tsx`<br>`day-console/live-function.tsx` | Works without signal. |
| Check guests in at the door | [ADoorCheck](screens/pictures/ADoorCheck.jpg) ([html](screens/html/ADoorCheck.html))<br>[AmDoorCheck](screens/pictures/AmDoorCheck.jpg) ([html](screens/html/AmDoorCheck.html)) | TW-76 | /weddings/[projectId]/check-in | `check-ins/check-in-page.tsx`<br>`check-ins/homes-at-door.tsx` | Works without signal. |
| Incidents on the day | [AProblems](screens/pictures/AProblems.jpg) ([html](screens/html/AProblems.html))<br>[AmProblems](screens/pictures/AmProblems.jpg) ([html](screens/html/AmProblems.html)) | TW-75 | /weddings/[projectId]/incidents | `incidents/incidents-page.tsx`<br>`incidents/open-incident.tsx` | A high one goes up after 15 minutes. The switch that shows one to the family is off by default, and never shows what it says, who has it or how bad it is. |
| Lost and found | [ALostFound](screens/pictures/ALostFound.jpg) ([html](screens/html/ALostFound.html))<br>[AmLostFound](screens/pictures/AmLostFound.jpg) ([html](screens/html/AmLostFound.html)) | TW-76 | /weddings/[projectId]/lost-and-found | `lost-property/lost-property-page.tsx` |  |
| No signal | [AmOffline](screens/pictures/AmOffline.jpg) ([html](screens/html/AmOffline.html)) | TW-76 | every page of the day | `day-phone/home-without-signal.tsx`<br>`day-phone/needs-signal.tsx` | The phone keeps a wedding from 7 days before to 2 days after. Phone only. |

## Settings (team)

Step 13

| Screen | Boards: laptop, phone | Wireframe | Address | File | Note |
|---|---|---|---|---|---|
| Settings, who sees what | [ASettings](screens/pictures/ASettings.jpg) ([html](screens/html/ASettings.html)) | TW-91 | /admin, /admin/roles | `admin/admin-console-screen.tsx`<br>`admin/roles-table.tsx` | The table is drawn from the permission matrix. Never type a right into the page. |
| People | [APeople](screens/pictures/APeople.jpg) ([html](screens/html/APeople.html))<br>[AmPeople](screens/pictures/AmPeople.jpg) ([html](screens/html/AmPeople.html)) | TW-90 | /admin/users, /admin/users/[userId] | `admin/staff-users-screen.tsx`<br>`admin/staff-user-detail-screen.tsx` |  |
| One role | [ARole](screens/pictures/ARole.jpg) ([html](screens/html/ARole.html))<br>[AmRole](screens/pictures/AmRole.jpg) ([html](screens/html/AmRole.html)) | TW-91 | /admin/roles (a role open) | `admin/roles-screen.tsx`<br>`admin/capability-picker.tsx` |  |
| Plans | [APlansAdm](screens/pictures/APlansAdm.jpg) ([html](screens/html/APlansAdm.html))<br>[AmPlansAdm](screens/pictures/AmPlansAdm.jpg) ([html](screens/html/AmPlansAdm.html)) | TW-92 | /admin/plans | `plans-admin/plans-screen.tsx` |  |
| Lists | [ALists](screens/pictures/ALists.jpg) ([html](screens/html/ALists.html))<br>[AmLists](screens/pictures/AmLists.jpg) ([html](screens/html/AmLists.html)) | TW-93 | /admin/reference-data | `admin/reference-data-screen.tsx` |  |
| Messages the app sends | [AMessages2](screens/pictures/AMessages2.jpg) ([html](screens/html/AMessages2.html))<br>[AmMessages2](screens/pictures/AmMessages2.jpg) ([html](screens/html/AmMessages2.html)) | TW-94 | /admin/notification-templates | `admin/notification-templates-screen.tsx` |  |
| Rules | [ARules](screens/pictures/ARules.jpg) ([html](screens/html/ARules.html))<br>[AmRules](screens/pictures/AmRules.jpg) ([html](screens/html/AmRules.html)) | TW-95 | /admin/configuration | `admin/configuration-screen.tsx` | The numbers come from the configuration, never from the board. |
| History | [AHistory](screens/pictures/AHistory.jpg) ([html](screens/html/AHistory.html))<br>[AmHistory](screens/pictures/AmHistory.jpg) ([html](screens/html/AmHistory.html)) | TW-96 | /admin/audit | `admin/audit-log-screen.tsx` |  |
| More (phone) | [AmMore](screens/pictures/AmMore.jpg) ([html](screens/html/AmMore.html)) | — | the More tab | `account/account-phone.tsx`<br>`account/more-links.tsx` | Phone only. |

## Website

Step 14

| Screen | Boards: laptop, phone | Wireframe | Address | File | Note |
|---|---|---|---|---|---|
| Home | [Main](screens/pictures/Main.jpg) ([html](screens/html/Main.html))<br>[AmHome](screens/pictures/AmHome.jpg) ([html](screens/html/AmHome.html)) | PUB-01 | / | *web* `features/home` |  |
| About | [AsAbout](screens/pictures/AsAbout.jpg) ([html](screens/html/AsAbout.html))<br>[AwAbout](screens/pictures/AwAbout.jpg) ([html](screens/html/AwAbout.html)) | PUB-05 | /about | *web* `features/about` |  |
| Hotel Consultancy | [AsHotelConsultancy](screens/pictures/AsHotelConsultancy.jpg) ([html](screens/html/AsHotelConsultancy.html))<br>[AwHotelConsultancy](screens/pictures/AwHotelConsultancy.jpg) ([html](screens/html/AwHotelConsultancy.html)) | new | /hotel-consultancy | *web* `features/hotel-consultancy` | The plan and the shortlist are drawn as examples and say so. |
| Our Expertise | [AsExpertise](screens/pictures/AsExpertise.jpg) ([html](screens/html/AsExpertise.html))<br>[AwExpertise](screens/pictures/AwExpertise.jpg) ([html](screens/html/AwExpertise.html)) | PUB-03 | /expertise | *web* `features/expertise` | Replaced /services, whose address leads here for good (`next.config.ts`). |
| Destinations | [AsDestinations](screens/pictures/AsDestinations.jpg) ([html](screens/html/AsDestinations.html))<br>[AwDestinations](screens/pictures/AwDestinations.jpg) ([html](screens/html/AwDestinations.html)) | PUB-04 | /destinations | *web* `features/destinations` |  |
| One destination | [AsDest](screens/pictures/AsDest.jpg) ([html](screens/html/AsDest.html))<br>[AwDest](screens/pictures/AwDest.jpg) ([html](screens/html/AwDest.html)) | PUB-04 | /destinations/[slug] | *web* `features/destinations/destination-page.tsx` |  |
| Our Work | [AsWork](screens/pictures/AsWork.jpg) ([html](screens/html/AsWork.html))<br>[AwWork](screens/pictures/AwWork.jpg) ([html](screens/html/AwWork.html)) | new | /our-work | *web* `features/our-work` | Out of the menu, the sitemap and search until `case-studies.ts` holds a real wedding; the address answers 404 till then. |
| One wedding, in full | [AsCase](screens/pictures/AsCase.jpg) ([html](screens/html/AsCase.html))<br>[AwCase](screens/pictures/AwCase.jpg) ([html](screens/html/AwCase.html)) | new | /our-work/[slug] | *web* `features/our-work/case-study-page.tsx` | Only with a real wedding and the family’s permission. |
| AMPMverse | [AsVerse](screens/pictures/AsVerse.jpg) ([html](screens/html/AsVerse.html))<br>[AwVerse](screens/pictures/AwVerse.jpg) ([html](screens/html/AwVerse.html)) | PUB-07 | /ampmverse | *web* `features/ampmverse` | The pictures of the app are files outside git: `apps/web/assets/app/README.md`. |
| How it works | [AsHow](screens/pictures/AsHow.jpg) ([html](screens/html/AsHow.html))<br>[AwHow](screens/pictures/AwHow.jpg) ([html](screens/html/AwHow.html)) | PUB-02 | /how-it-works | *web* `features/how-it-works` |  |
| Ways to get access | [AsAccess](screens/pictures/AsAccess.jpg) ([html](screens/html/AsAccess.html))<br>[AwAccess](screens/pictures/AwAccess.jpg) ([html](screens/html/AwAccess.html)) | PUB-07 | /access | *web* `features/access` | The price comes from the API’s public plan, not from the page. |
| Insights | [AsInsights](screens/pictures/AsInsights.jpg) ([html](screens/html/AsInsights.html))<br>[AwInsights](screens/pictures/AwInsights.jpg) ([html](screens/html/AwInsights.html)) | new | /insights | *web* `features/insights` | Out of the menu, the sitemap and search until `articles.ts` holds three; the address answers 404 till then. |
| One article | [AsArticle](screens/pictures/AsArticle.jpg) ([html](screens/html/AsArticle.html))<br>[AwArticle](screens/pictures/AwArticle.jpg) ([html](screens/html/AwArticle.html)) | new | /insights/[slug] | *web* `features/insights/article-page.tsx` |  |
| Contact | [AsContact](screens/pictures/AsContact.jpg) ([html](screens/html/AsContact.html))<br>[AwContact](screens/pictures/AwContact.jpg) ([html](screens/html/AwContact.html)) | PUB-06 | /contact | *web* `components/contact-form.tsx`<br>*web* `components/enquiry-fields.tsx` | Keep the fields, the consent and the bot check exactly as they are. |
| Thank you | [AsThanks](screens/pictures/AsThanks.jpg) ([html](screens/html/AsThanks.html))<br>[AwThanks](screens/pictures/AwThanks.jpg) ([html](screens/html/AwThanks.html)) | PUB-09 | /contact (sent) | *web* `components/contact/request-received.tsx` |  |
| Privacy and terms | [AsLegal](screens/pictures/AsLegal.jpg) ([html](screens/html/AsLegal.html))<br>[AwLegal](screens/pictures/AwLegal.jpg) ([html](screens/html/AwLegal.html)) | PUB-08 | /privacy, /terms, /refunds | *web* `features/legal` | The words come from the API and do not change. |
| Page not found | [AsLost](screens/pictures/AsLost.jpg) ([html](screens/html/AsLost.html))<br>[AwLost](screens/pictures/AwLost.jpg) ([html](screens/html/AwLost.html)) | — | any wrong address | *web* `features/errors/not-found-page.tsx` |  |
| The phone menu | [AwMenu](screens/pictures/AwMenu.jpg) ([html](screens/html/AwMenu.html)) | — | every page | *web* `components/site/mobile-menu-panel.tsx` | Below 1280. Phone only. |

## Guest RSVP

Step 15

| Screen | Boards: laptop, phone | Wireframe | Address | File | Note |
|---|---|---|---|---|---|
| Invitation | [ARsvp1](screens/pictures/ARsvp1.jpg) ([html](screens/html/ARsvp1.html))<br>[AmRsvp1](screens/pictures/AmRsvp1.jpg) ([html](screens/html/AmRsvp1.html)) | GR-01 | /rsvp | *web* `features/rsvp/welcome-page.tsx` |  |
| Is this you | [ARsvpConfirm](screens/pictures/ARsvpConfirm.jpg) ([html](screens/html/ARsvpConfirm.html))<br>[AmRsvpConfirm](screens/pictures/AmRsvpConfirm.jpg) ([html](screens/html/AmRsvpConfirm.html)) | GR-02 | /rsvp/household | *web* `features/rsvp/household-page.tsx`<br>*web* `features/rsvp/its-us-step.tsx` |  |
| Who’s coming | [ARsvp2](screens/pictures/ARsvp2.jpg) ([html](screens/html/ARsvp2.html))<br>[AmRsvp2](screens/pictures/AmRsvp2.jpg) ([html](screens/html/AmRsvp2.html)) | GR-03 | /rsvp/coming | *web* `features/rsvp/coming-page.tsx`<br>*web* `features/rsvp/coming-cards.tsx`<br>*web* `features/rsvp/coming-table.tsx` |  |
| Adding somebody | [ARsvpAdd](screens/pictures/ARsvpAdd.jpg) ([html](screens/html/ARsvpAdd.html))<br>[AmRsvpAdd](screens/pictures/AmRsvpAdd.jpg) ([html](screens/html/AmRsvpAdd.html)) | GR-03 | /rsvp/household | *web* `features/rsvp/bring-somebody.tsx` |  |
| Meals | [ARsvpMeals](screens/pictures/ARsvpMeals.jpg) ([html](screens/html/ARsvpMeals.html))<br>[AmRsvpMeals](screens/pictures/AmRsvpMeals.jpg) ([html](screens/html/AmRsvpMeals.html)) | GR-04 | /rsvp/meals | *web* `features/rsvp/meals-page.tsx`<br>*web* `features/rsvp/meal-card.tsx` | The family never sees allergies or needs, and the page says so. |
| Travel and room | [ARsvpTravel](screens/pictures/ARsvpTravel.jpg) ([html](screens/html/ARsvpTravel.html))<br>[AmRsvpTravel](screens/pictures/AmRsvpTravel.jpg) ([html](screens/html/AmRsvpTravel.html)) | GR-05 | /rsvp/travel | *web* `features/rsvp/travel-page.tsx`<br>*web* `features/rsvp/room-part.tsx` |  |
| Check and send | [ARsvpReview](screens/pictures/ARsvpReview.jpg) ([html](screens/html/ARsvpReview.html))<br>[AmRsvpReview](screens/pictures/AmRsvpReview.jpg) ([html](screens/html/AmRsvpReview.html)) | GR-06 | /rsvp/check | *web* `features/rsvp/check-page.tsx` |  |
| Reply sent | [ARsvp3](screens/pictures/ARsvp3.jpg) ([html](screens/html/ARsvp3.html))<br>[AmRsvp3](screens/pictures/AmRsvp3.jpg) ([html](screens/html/AmRsvp3.html)) | GR-07 | /rsvp/done | *web* `features/rsvp/done-page.tsx` |  |
| An ID for the hotel | [ARsvpId](screens/pictures/ARsvpId.jpg) ([html](screens/html/ARsvpId.html))<br>[AmRsvpId](screens/pictures/AmRsvpId.jpg) ([html](screens/html/AmRsvpId.html)) | GR-05 | /rsvp/identity | *web* `features/rsvp/identity-page.tsx`<br>*web* `features/rsvp/identity-list.tsx` | How long papers are kept: the numbers stay as the configuration has them (open question 2). |
| Something changed | [ARsvpHelp](screens/pictures/ARsvpHelp.jpg) ([html](screens/html/ARsvpHelp.html))<br>[AmRsvpHelp](screens/pictures/AmRsvpHelp.jpg) ([html](screens/html/AmRsvpHelp.html)) | GR-09 | /rsvp/ask | *web* `features/rsvp/ask-page.tsx` |  |
| Message sent | [ARsvpSent](screens/pictures/ARsvpSent.jpg) ([html](screens/html/ARsvpSent.html))<br>[AmRsvpSent](screens/pictures/AmRsvpSent.jpg) ([html](screens/html/AmRsvpSent.html)) | GR-09 | /rsvp/ask (sent) | *web* `features/rsvp/ask-page.tsx` |  |
| Who are you | [ARsvpWho](screens/pictures/ARsvpWho.jpg) ([html](screens/html/ARsvpWho.html))<br>[AmRsvpWho](screens/pictures/AmRsvpWho.jpg) ([html](screens/html/AmRsvpWho.html)) | GR-02 | /rsvp (a shared link) | *web* `features/rsvp/who-step.tsx` |  |
| The code | [ARsvpCode](screens/pictures/ARsvpCode.jpg) ([html](screens/html/ARsvpCode.html))<br>[AmRsvpCode](screens/pictures/AmRsvpCode.jpg) ([html](screens/html/AmRsvpCode.html)) | GR-02 | /rsvp (a shared link) | *web* `features/rsvp/code-step.tsx` |  |
| That’s not us | [ARsvpNotUs](screens/pictures/ARsvpNotUs.jpg) ([html](screens/html/ARsvpNotUs.html))<br>[AmRsvpNotUs](screens/pictures/AmRsvpNotUs.jpg) ([html](screens/html/AmRsvpNotUs.html)) | GR-02 | /rsvp/household | *web* `features/rsvp/not-us-step.tsx` |  |
| Not found | [ARsvpHeld](screens/pictures/ARsvpHeld.jpg) ([html](screens/html/ARsvpHeld.html))<br>[AmRsvpHeld](screens/pictures/AmRsvpHeld.jpg) ([html](screens/html/AmRsvpHeld.html)) | GR-02 | /rsvp (a shared link) | *web* `features/rsvp/who-step.tsx` |  |
| Link stopped | [ARsvpGone](screens/pictures/ARsvpGone.jpg) ([html](screens/html/ARsvpGone.html))<br>[AmRsvpGone](screens/pictures/AmRsvpGone.jpg) ([html](screens/html/AmRsvpGone.html)) | GR-08 | /rsvp | *web* `features/rsvp/link-gone.tsx` |  |
| A new link | [ARsvpNewLink](screens/pictures/ARsvpNewLink.jpg) ([html](screens/html/ARsvpNewLink.html))<br>[AmRsvpNewLink](screens/pictures/AmRsvpNewLink.jpg) ([html](screens/html/AmRsvpNewLink.html)) | GR-08 | /rsvp | *web* `features/rsvp/link-gone.tsx` |  |
| Invitation in Hindi | [ARsvpHindi](screens/pictures/ARsvpHindi.jpg) ([html](screens/html/ARsvpHindi.html))<br>[AmRsvpHindi](screens/pictures/AmRsvpHindi.jpg) ([html](screens/html/AmRsvpHindi.html)) | GR-01 | /rsvp | *web* `features/rsvp/language-switch.tsx`<br>*web* `features/rsvp/rsvp-copy.hi.ts` | The Hindi words come from the code. Headlines in Tiro Devanagari Hindi, the rest in Noto Sans Devanagari. |

## Hotel form

Step 16

| Screen | Boards: laptop, phone | Wireframe | Address | File | Note |
|---|---|---|---|---|---|
| Overview | [AHotelForm](screens/pictures/AHotelForm.jpg) ([html](screens/html/AHotelForm.html))<br>[AmHotelForm](screens/pictures/AmHotelForm.jpg) ([html](screens/html/AmHotelForm.html)) | HF-04 | /hotel-form/overview | *web* `features/hotel-form/overview-page.tsx`<br>*web* `features/hotel-form/overview-sections.tsx`<br>*web* `features/hotel-form/overview-progress.tsx` |  |
| One section (venues) | [AHotelVenue](screens/pictures/AHotelVenue.jpg) ([html](screens/html/AHotelVenue.html))<br>[AmHotelVenue](screens/pictures/AmHotelVenue.jpg) ([html](screens/html/AmHotelVenue.html)) | HF-05 | /hotel-form/sections/[section] | *web* `features/hotel-form/sections` | One board stands for every section. |

## The style guide

| Page | Board |
|---|---|
| Colour, type and spacing | [AGuide1](screens/pictures/AGuide1.jpg) ([html](screens/html/AGuide1.html)) |
| Parts | [AGuide2](screens/pictures/AGuide2.jpg) ([html](screens/html/AGuide2.html)) |
| Patterns: photographs, plans, comparing, prices | [AGuide3](screens/pictures/AGuide3.jpg) ([html](screens/html/AGuide3.html)) |
| States: loading, empty, wrong, finished | [AGuide4](screens/pictures/AGuide4.jpg) ([html](screens/html/AGuide4.html)) |
| The website in Next.js | [AGuide5](screens/pictures/AGuide5.jpg) ([html](screens/html/AGuide5.html)) |
| What was checked and fixed | [AAudit](screens/pictures/AAudit.jpg) ([html](screens/html/AAudit.html)) |
| Checked against the decisions | [ARulesCheck](screens/pictures/ARulesCheck.jpg) ([html](screens/html/ARulesCheck.html)) |

The style guide was drawn before the patch. Where they differ (the token names, Rozha One, "what changes in the app"), DESIGN.md is right.

## Pages without a board

They are in [GAPS.md](GAPS.md), each with the board to follow.
