# The team's new dashboard: audit and plan

**Date:** 24 December 2026 · **For:** the developer (AMPM's one-person team with Claude Code, D-012) · **Status:** passed by the developer on 25 December 2026 (D-350). Steps 1 to 7 are live (PRs #342 and #343, D-352), and the switch has been on for the whole team since 25 December 2026. Steps 8 to 14 are on `main` and not live yet (PRs #345, #346, #348, #350, #351, #352 and #354; D-355, D-356, D-358, D-361, D-362, D-363 and D-366). Step 15's walk through as every role is done and what it found is fixed (D-368); its test build for phones waits for the developer's word. Step 16 is to come.

It puts sample B into the real app for every role, without anyone losing a page. Sample B is a menu in two steps: a few places on the left, then the pages of the place you are in. The pages are light.

| | |
|---|---|
| Menus for a Super Admin | 10 today, 8 after |
| Steps | 16, one pull request each |
| New tables, new permissions | None |
| Server change | One switch, so the new look can be turned on and off |
| Clients, demo visitors, hotels | No change |

**Read on:** `main` at `99fc761c`. Each role's menu, phone tabs and wedding pages below come from running the app's own rules, not from reading them by eye. The samples and a drawing of each role's menu are on the private canvas "AMPM dashboard samples".

## 1. What the audit found

**Safe already**

- One list decides every menu (`staff-area-list.ts`). The new places can be built on top of it, so who may open what is not touched.
- The server refuses a page a person may not open, whatever the menu shows.
- Every page draws its background through one shared part (`Screen`), and colours have names. The light look is set in a few places, not on 84 pages.
- Pop-ups and messages are cream already, so they stay as they are.
- No page's address changes. Links in emails, notices and bookmarks keep working.
- 533 tests around the menu, Home, the account and the shared parts pass today. That is the starting line.

**What would break if the samples were built exactly as drawn**

| # | Found | What the plan does | Step |
|---|---|---|---|
| 1 | The samples show a Super Admin with weddings on. In production weddings are off, so Weddings, Vendors, Tasks, the calendar and part of Money are not there. | Every step is built and checked with weddings off and on. | all |
| 2 | The phone sample has fixed tabs. A Vendor Coordinator needs Vendors, and a Project Manager needs Tasks. | Tabs are chosen for each role (section 2). | 3, 5 |
| 3 | On the phone today, the Hotel team finds Hotels only under More. Finance would find Finance only under More once weddings are on. | Each role's own work gets a tab. | 5 |
| 4 | Chats, enquiries and families' requests have different permissions. Four roles never see enquiries. | Inbox shows only the pages the person has. With one page there is no second step. | 3, 6 |
| 5 | Enquiries and Chats already have a list of their own beside the open one. A page list beside that makes four columns. | On those pages the place's pages stand as a row of chips on top. | 4 |
| 6 | A page list takes room. At 1200 wide a page would be narrower than any page is today. | The list stands open from 1280. Below that it is a row of chips. | 4 |
| 7 | Today's pearl words, gold links and yellow warnings cannot be read on a light page. | They change with the background. The light set is checked: every pair of words and background is 5.1 to 1 or better, and the rule is 4.5. | 7 |
| 8 | The account pages serve the team and clients. | They turn light only for the team. | 7 |
| 9 | Two pages have the address of another place: "Where leads come from" is under Finance and "Saved by clients" under Hotels, and both addresses start with leads. | Each page is marked by its new place, not by its address. | 3 |
| 10 | The phone's More page also holds notices, "What we send you", privacy, terms, "not part of your role" and sign out. The sample leaves some out. | Menu keeps all of them. | 5 |
| 11 | Phones with an older test build keep the old menu until they update. | Nothing on the server changes for them, so they go on working. | 15 |
| 12 | Phase 3 adds a Guests place and nine team pages. | This plan comes first, or those pages are built twice. Guests goes after Weddings. | 3 |

## 2. Every role

The places are the same for everyone, and in the same order: **Home, Inbox, Clients, Weddings, Hotels, Vendors, Money, Settings.** A person sees the ones their role opens.

### With weddings off, as they are now

| Role | Places | Phone tabs, then Menu |
|---|---|---|
| Super Admin | Home, Inbox, Clients, Hotels, Money, Settings | Home, Inbox, Clients, Hotels |
| Sales | Home, Inbox, Clients, Money, Settings | Home, Inbox, Clients, Money |
| Hotel team | Home, Inbox, Clients, Hotels, Settings | Home, Inbox, Hotels, Clients |
| Finance | Home, Inbox, Money, Settings | Home, Inbox, Money |
| Project Manager | Home, Inbox, Clients, Settings | Home, Inbox, Clients |
| Creative, Vendor Coordinator, RSVP, Hospitality | Home, Inbox, Settings | Home, Inbox |
| No role yet | Home, Settings | Home |

### With weddings on

| Role | Places | Phone tabs, then Menu |
|---|---|---|
| Super Admin | All eight | Home, Inbox, Clients, Weddings |
| Sales | All but Hotels | Home, Inbox, Clients, Weddings |
| Hotel team | All but Vendors; Money holds only Reports, so it is called Reports | Home, Inbox, Hotels, Weddings |
| Finance | Home, Inbox, Weddings, Vendors, Money, Settings | Home, Inbox, Money, Weddings |
| Project Manager | All but Hotels | Home, Weddings, Tasks, Inbox |
| Vendor Coordinator | Home, Inbox, Weddings, Vendors, Reports, Settings | Home, Weddings, Vendors, Tasks |
| Creative, Hospitality | Home, Inbox, Weddings, Vendors, Settings | Home, Weddings, Tasks, Inbox |
| RSVP | Home, Inbox, Weddings, Settings | Home, Weddings, Tasks, Inbox |
| No role yet | Home, Settings | Home |

**The rule for the phone.** Home, Inbox, the person's own desk, then Weddings. The desk is Clients for whoever may add leads, else Hotels, else Money, else Clients to read. While weddings are off, the next desk they have takes the fourth tab. Someone who works only on their own weddings keeps the tabs they have today.

**Two roles, or a role you made yourself.** The same rule reads what the person may do, not the role's name. Sales with Hotel team gets both sets of pages. A custom role that opens only leads and enquiries gets Home, Inbox, Clients and Settings.

### Pages inside a wedding

Nothing changes here but the look. Each role keeps exactly these.

| Role | Pages |
|---|---|
| Super Admin, Project Manager | Overview, Functions, Designs, Vendors, Budget, Invitations, Contracts, Payments, Requests, Approvals, Files, People, Hotels |
| Sales | Overview, Functions, Contracts, Payments, Requests, Files, People |
| Hotel team | Overview, Functions, Budget, Contracts, Payments, Requests, Files, Hotels |
| Finance | Overview, Functions, Vendors, Budget, Contracts, Payments, Requests, Files |
| Vendor Coordinator | Overview, Functions, Designs, Vendors, Budget, Contracts, Payments, Requests, Files, People, Hotels |
| Creative | Overview, Functions, Designs, Vendors, Budget, Invitations, Requests, Files, People, Hotels |
| Hospitality | Overview, Functions, Designs, Vendors, Budget, Requests, Files, People, Hotels |
| RSVP | Overview, Functions, Designs, Invitations, Requests, Files, People, Hotels |

### What Home shows

| Role | With weddings off | Added with weddings on |
|---|---|---|
| Super Admin | Chats, enquiries, old hotel rates, new leads, plans ending | Families' requests, tasks, the next 14 days, what is late, the money due |
| Sales | Chats, enquiries, new leads, plans ending | Tasks, the next 14 days, what is late, the money due |
| Hotel team | Chats, enquiries, old hotel rates, new leads | Families' requests, tasks, the next 14 days, what is late |
| Finance | Chats, enquiries, plans ending | Tasks, the next 14 days, what is late, the money due |
| Project Manager | Chats, new leads | Enquiries, families' requests, tasks, the next 14 days, what is late, the money due on their weddings |
| Creative, Vendor Coordinator, RSVP, Hospitality | Chats | Families' requests, tasks, the next 14 days, what is late |
| No role yet | "Nothing here yet", and who adds them | The same |

### Everyone who is not the team

| Who | What changes |
|---|---|
| A client looking for a hotel | Nothing |
| A family whose wedding AMPM plans | Nothing |
| A demo visitor | Nothing |
| A client whose plan has ended, or whose account is paused | Nothing |
| A hotel filling in its form | Nothing: it is another website |

Their menus, colours and pages stay on the midnight look. Their own menu tests must pass unchanged in every step.

## 3. Where every page goes

| Place | Its pages | Where they are today |
|---|---|---|
| Home | Today, Calendar, Tasks | Home; Tasks was a menu of its own |
| Inbox | Everything (new), Chats, Enquiries, Families' requests | Inbox, Enquiries, and Weddings |
| Clients | Leads, Client accounts, Where leads come from | Leads and clients; the last was in Finance |
| Weddings | All weddings, New wedding | Weddings |
| Hotels | All hotels, Destinations, Rates to check, Hotel forms, Import, Saved by clients | Hotels |
| Vendors | All vendors, What vendors do | Vendors |
| Money | Wedding payments, Plan payments, Check against the bank, For the accountant, Reports | Finance and reports |
| Settings | You: Your account, Notifications. Your team: People, Roles. How AMPM works: Rules, Plans and demo, Lists. Words: Message texts, Legal texts. Records: History, Sent messages, All files, Hotel contributors, Clean-ups. Last and apart, For the developer: Developer (D-440) | Settings, as one long list |

Eight names change. "Finance and reports" is Money, "Leads and clients" is Clients, "Tasks and operations" is Tasks, "Requests" is Families' requests, "Payments" is Plan payments, "Messages" is Message texts, "Files" is All files, and the phone's "More" is Menu. What the menu calls Inbox today, the chats alone, becomes the page Chats. The browser tab uses the same names, as it does today.

## 4. What the samples show, against what AMPM has

| In the samples | Is it real? | In the first version |
|---|---|---|
| Who waits, and for how long | Yes, for chats, enquiries and requests | Shown |
| "Late" on a chat | Yes: after the minutes set in Rules | Shown |
| "Late" on an enquiry or a request | No: AMPM has set no time to answer them | Shows how long, never "late", until AMPM gives the hours |
| Tasks, yours and everyone's, late or due | Yes | Shown |
| The next 14 days, visits and payments | Yes | Shown |
| "8 of 10 ready" on a function | No: a function says not started, in progress, blocked or ready | Shows those words on the wedding's own pages. Home says only "Not confirmed yet": the calendar it reads does not carry the words, and phone apps already installed would refuse a calendar that did |
| "Ready" for a whole wedding in the list | No | Left out |
| Money late, and due in the next 30 days | Yes | Shown |
| "Received" this month | No total exists | Left out |
| "Your team today" | No count for each person exists | Left out |
| "In clients' lists" beside an old rate | Not counted together | Left out |
| Vendors' next job, weddings with us, contract | Yes | Shown |
| Leads: call today, no next step, the board | Yes | Shown |
| One search over everything | No | Each list keeps its own search |
| "Find a rule" | Not yet, and needs no server work | Added |
| Gold counts in the menu | Yes: chats, enquiries, requests, tasks due | Shown |
| Plain totals in the menu | Only weddings and vendors | Only where they are real |

A screen shows only what is true, so nothing is invented to fill a gap. What is left out needs new work on the server, and can come later as its own small step.

## 5. The steps

Everything after step 2 is behind the switch, so production looks the same until it is turned on.

**A. A safety net first**

| Step | What is built | Done when |
|---|---|---|
| 1 | A record of today: each role's menu, tabs and wedding pages, with weddings off and on, and pictures of the team's main pages at five widths. | A test fails if any role loses or gains a page. |
| 2 | The switch in Settings, Rules: off, on for Super Admins only, or on for the team. The server tells the app. | Off changes nothing for anyone, on old and new phone builds. |
| 3 | The places and the phone's tabs, worked out from today's list. Nothing is drawn. | The 223 pages counted over all roles, off and on, each have one place. |

**B. The menu**

| Step | What is built | Done when |
|---|---|---|
| 4 | On a computer: the narrow menu of places at every width from 768, the page list beside it from 1280, and a row of chips below that and on Enquiries and Chats. | Every page is one or two presses away at 768, 1024, 1200, 1280 and 1440, by mouse and by keyboard. |
| 5 | On a phone: each role's tabs, the chips on top, and Menu in place of More. | The bar stays still between pages, and all that More holds is in Menu. |
| 6 | Inbox opens on Everything: what waits for AMPM from the lists the person has, longest wait first. | Each row opens the same page as today, and no role sees a row it could not open. |

After step 6 you can turn it on for yourself, on the live app, before anyone else has it.

**C. The look**

| Step | What is built | Done when |
|---|---|---|
| 7 | The light background for the team, with its cards, buttons, lines and focus rings, on the web and the phone. | Every pair of colours passes, and no client page has moved by a pixel. |
| 8 | Home for each role (section 2). | Each role's Home shows its blocks and no empty ones. |
| 9 | A wedding: its pages in the list at the left on a computer, grouped, and as tiles on a phone. | Each role has the pages of section 2, and Back returns to the weddings. |

**D. The pages, place by place**

| Step | Pages |
|---|---|
| 10 | Clients: leads, accounts |
| 11 | Weddings and Vendors |
| 12 | Hotels |
| 13 | Money |
| 14 | Settings in its five groups, and Rules with its search |

Each changes how a page is laid out, never what it does. Forms and what they check are not touched.

**E. Turning it on**

| Step | What happens |
|---|---|
| 15 | A walk through as each of the nine roles, with weddings off and on, on a computer and a phone. A new test build for phones. The written guides get the new names. You turn it on for Super Admins, then for the team. |
| 16 | After two weeks with nothing to put right, the old menu and the switch are removed. |

Phase 2's 36 steps were built in three days, from 22 to 24 December. At that pace these 16 are about a day and a half of building, plus your own looks after steps 6 and 15.

## 6. How we know nothing broke

In every step:

- `pnpm check` is green, with the client's menu tests unchanged.
- The step 1 record is run for the nine roles, no role, two roles at once and a custom role, with weddings off and on.
- Pictures at 390, 768, 1024, 1280 and 1440 are laid beside those of step 1.
- With the switch off, those pictures are the same as before.
- Keyboard order, screen reader names, 200% text and targets of 44 are checked on what changed.
- One gate looks at loading, empty, error and offline, since those show least often.

Three places need the most care:

1. **The frame around the pages** (`app-chrome.tsx`). It measures the menu and keeps the pages clear of it. The narrow menu keeps the 80 it has when folded today, so from 768 to 1199 the pages do not move. From 1200 to 1279 they get wider.
2. **The phone's tab bar** (`tab-bar-dock.tsx`). One bar lies over all the pages. It keeps its place; only its tabs change.
3. **The first moment of a page,** before the app knows who is signed in. The background follows the address and what the person had last time on this device, so nobody sees dark turn to light but once, on their first visit after the switch (D-352).

## 7. If something is wrong

- **At once:** turn the switch off in Settings, Rules. The old menu and look are back the next time a person opens AMPM. No deploy, no phone update.
- **For one step:** each is a pull request of its own and can be taken back alone.
- **Data:** nothing in the database changes, so there is nothing to restore.

## 8. What needs a decision

| # | Question | Until it is answered |
|---|---|---|
| 1 | Build it before Phase 3? Phase 3 adds a Guests place and nine team pages on top of the menu. | Recommended: yes |
| 2 | Within how many hours does AMPM answer an enquiry, and a family's request? | The time waited is shown, and nothing is called late |
| 3 | The team's pages turn light, while clients keep the midnight look. The design guide says "dark only" today. | Decided: yes, as in sample B (D-352) |

## 9. Not in this plan

- One search over everything, "Your team today", money received in a month, and old rates that are in clients' lists. Each needs work on the server.
- Any change to who may open what.
- Any change to the client's app, the website or the hotel form.
