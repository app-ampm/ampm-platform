# How AMPM's apps behave

How the product works, whatever it looks like: the menus, who is offered what, pop-ups, movement, words. How it looks is in [dusk.md](dusk.md). It was written with the design before Dusk (sections 7 and 8 of [Festival Night](archive/festival-night.md)) and holds as it did.

## 1. Navigation

- **The team's menu** (D-350, behind the switch in Settings, Rules, which is on) has two steps. It shows only what exists and what the person's role grants. The places stand at the left, 80 wide at every width from 768: Home, Inbox, Clients, Weddings, Hotels, Vendors, Money, and Settings with the person at the foot. The open place's pages stand beside them in a list from 1280, and as a row of chips over the page below that, and on Hotel requests and Chats, which have a list of their own. The person can hide the list: it is a row then wherever it stood, a record included, with the button that brings it back. A place with one page has no second step. A page the menu lists has no arrow back.
- **A wedding's own pages** (D-356) take the place's second step while a wedding is open: "All weddings" as the way back, the wedding's name, then Overview, Functions and People, and the rest under Design, Bookings, Money and With the family. Each person has the pages their role opens and no empty heading. From 1280 they are the list, below that the row of chips. On a phone the wedding's first page shows them as tiles under its name ("All its pages"), and each page has the row over it with the wedding's name and an arrow to the wedding. Going from one of its pages to another replaces it, so Back leaves the wedding. Requests waiting for AMPM are counted in gold; approvals the family still owes are a plain figure.
- **A list's page** (D-358): the title says how many, with one line about them and one gold button (`TeamListHeader`). Under it one row: the search, then what narrows the list as pills that say the choice ("Stage All", "With Everyone"; `ListTools`, `ValuePill`, `look="pill"` on `Select` and `DateRangeField`), and at its end another way to show the list. What is used less is behind Filters, which says how many are on. The table stands on the page, without a card (`TablePanel`). On a phone the search opens from a round button beside a round gold one. Leads come in order of need: calls due, new ones with nobody on them, those with no next step, then the rest; a phone has the first four with a call button each, then how far everyone is, then everyone else.
- **Weddings and vendors** (D-361) have the same row: "Show" and "Run by" for the weddings, "Work", "Status" and "Free on" for the vendors. On a phone the choice used most stays as chips, and the page opens with what is next: the nearest wedding with its picture, the vendors whose contract for their next wedding is not signed. In a table a status is plain words, and gold with the waiting mark only where somebody has to act (`StatusMark`).
- **Hotels** (D-362): "Place", "Checks" and "Status" stand beside the search, and Import and More beside Add hotel. A phone opens with up to three hotels whose rates are the oldest, with one button to check them; a hotel there is its photograph or its initial, its name, where it is and how it stands (`HotelPhoneRow`, on the shared `PhoneRow`), and the same row serves Rates to check, Hotel forms and Saved by clients. More holds only what there is to do, since the menu lists the pages. A table beside a card keeps a wider gap (`useGapBesideTable`), because its rows reach past its words.
- **Money** (D-363): figures stand in one line on the page, not on cards (`PageFigures`): what each is, how much, and a note that is gold only when it is late. Each list has one "Show" pick (`ViewPick`: a pill at a desk, chips on a phone, or the pill on both where the names are long). A phone opens Wedding payments with the family that is late the longest on the ivory card, and the list then starts at what is due next. On Plan payments a phone's row opens the record sheet itself, so the gold button is there at a desk only, where a row is picked first.
- **Settings** (D-366): each page has its title, one line of what it is for, and one search; what narrows a list stands beside the search as picks with their answer in them ("Who: Anyone"), in a row that scrolls on a phone. The Rules are one list, a line for each rule with its value and "Change" (or "See", for a rule kept elsewhere and for whoever may only read), with the kinds of rule beside it from 1280 and as chips below. The search looks in every kind. Rules with no value yet are said first, on the ivory card, and only to someone who may set them. What stands beside a long list stays in the window as the list moves (`StaysInView`). On a phone the Settings list says what waits ("Six have no value yet") with a count in gold, and people, history, sent messages and files are short rows; files are rows until 1024.
- **What a role is offered** (D-368): a tab, a button or a line that asks for something shows only to who may open or do it, by the same rules as the server (`useStaffAccess`, `useHotelRecordPermissions`, `useProposalAccess`; for a change of status the engine's own `canTransition`, as `enquiryMoves` does). A reader's empty page says what will be there, not what to add; one tab alone is no strip. Home's ivory card names only someone the reader can answer; who waits for a colleague stands under "Waiting for a reply".
- **A phone keeps the phone's layout** (D-475): in the app it stands upright, and its layout is the phone's however wide it is held (`isPhoneWindow` in `packages/ui`: the window's shorter side under 540). A film full screen still turns. A tablet turns freely, and has the menu at its left both ways.
- **The team's phone tabs** are the role's own: Home, then up to three places it works in most, then Menu, which holds the other places as tiles.
- **Everything**, the Inbox's first page, has all who wait for AMPM in one list, the longest wait first, and as many as the menu's gold count. Only a chat is ever late: AMPM has set no hours for an enquiry or a request.
- **Counts:** a badge when someone is waiting on AMPM (Inbox, Hotel requests), or AMPM on the client (a proposal to answer, notices, answered chats), plain muted figures otherwise. The chats count where the chat opens: on its own pill from 768, on Home on a phone.
- **While the switch is off** the team has the menu that came before: one rail of areas, 268 wide from 1200 and icons with their names from 768, with the person's first four areas and More on a phone (D-276). It goes once the new menu has been in use for a while.
- **Client navigation, phone and browser:** Home, Hotels, Enquiries, Wedding, More, with Messages at the right in a browser. Approvals takes the place of Enquiries once a wedding opens (D-318), and Enquiries moves under More; in a browser Requests takes More's own place then (D-320), and what was under More is behind the avatar; until then there is nothing to approve. Enquiries is locked until the plan holds it, and a demo has none: what it asks goes to Sales.
- **The hotel pages** (Search, Places, Saved) are tabs over each other at every width, so what a client kept is always a press away. The side by side lies under Saved.
- **A row that hides choices says so:** an arrow at the end that hides them, on filters, tabs and the menu.
- **Settings** holds the admin console's pages, with a list of them at the left at a desk.
- **A failure stays until it is closed, or until the same thing goes through.** `Toast` takes a confirmation away after four seconds and keeps a problem (`warning`, `danger`); the same problem again takes the first one's place, and a problem about a save goes once that save went through (`createChangeWatch`). What failed on another row stays. An answer AMPM's API did not write (a gateway's own page) reads "Something went wrong on our side. Try again in a minute.", never a number.
- **A failure says what was not done.** The server's own sentence where it says why ("Somebody else changed it"), otherwise the page's: `failureWords(error, "We couldn’t save the note. Try again.")`. Never `error.message` alone: for a fault of the server's it only says that something went wrong.
- **A message is over whatever is open.** A pop-up is a window above the app's, so while one is open its own window draws the toasts (`ToastLayer`): the topmost pop-up's, over a question on it too, and the page's again once it closes. The message keeps its place, stays or leaves as it would on the page, and a screen reader hears it once. A pop-up tall enough to reach it gets shorter from its top, so its title, its cross and its button stay in reach; nothing else moves. A refusal is shown once: under its field where it is printed there, else as the toast, never both. Whatever opens a `Modal` of its own ends it with `<ToastLayer isOpen={open} />`.
- **A pop-up goes with its page.** A notification, a link or the browser's Back and Forward can bring another page in front while one is open. It then closes, as a press outside it would; with something typed in it, it asks "Leave without saving?" over the new page, where "Stay here" goes back to the form as it was and "Leave it" shows the page. A filter put in the same page's address changes nothing. Pop-ups over each other go one at a time, the top one first: iOS leaves the lower of two there for good, unseen, over a page that then takes no touch. `Sheet`, `Drawer` and `PictureViewer` do all this by themselves, and the app says which page shows (`PageSheets`, `PageInFront`). Whatever opens a `Modal` of its own takes `useSheetPage` (D-398).
- **A pop-up says its name and starts where the typing does.** `Sheet` and `Drawer` give the browser's dialog their title, and with a mouse or a pad at hand a sheet opens with the focus in its first field, of any kind; on a phone it waits for a press, since the keyboard would cover the form. Closing it gives the focus back to what opened it.
- **The browser's tab names the page**, its name first ("Enquiries, AMPM"), in the menu's own words where the menu lists it (`apps/mobile/src/navigation/page-names.ts`; a test fails for a new page without one). A record's page says what it is and never whose.
- **What opens something answers the pointer.** On a computer a table's row, a list's row and a card that opens lighten a little as the pointer passes over them (they darken on ivory), with `pressableRowStyles` where they have no fill of their own. A table's row has its focus ring inside its edge (`shadow-halo-inside`), since the table cuts off what is outside.
- **The menu comes first by keyboard,** before the page: `AppChrome` draws the rail and the top navigation before the screens, and over them by `z-raised`. A phone's tab bar comes last, as it stands.
- **What opens a page is a link.** In a browser every area of the menu, tab, card, row and button that opens a page has its address, so it opens in a new tab and can be copied. A plain press stays in the app. What does something else, or opens a pop-up, is a button.
- **The browser's Back undoes one press,** the menu's included. A page that opens over another has an arrow to the page it came from; opened by its address, from an email or a bookmark, the arrow goes to the page it belongs to (`useBackTo`, never `router.back()` alone).
- **One press never loses what was typed.** Whatever would lose it asks "Leave without saving?" first: a `Sheet` does so by itself, a form with a page of its own through `useUnsavedPage` and `UnsavedSheet`. In a browser the menu lays the next page over the form, and Back finds it as it was.
- **Enquiries** stand longest wait first for the team: what waits on AMPM, then what waits on the hotel or the client, then what is done, newest first (`apps/api/src/modules/consultancy/enquiry-queue.ts`). One client's own, on their list and on their account's page, stay newest first.
- **The inbox** opens on who waits (`waiting`), longest wait first; the other views are the person's own, no owner, everyone and closed.
- **A locked tab opens a page** that shows what's inside and who to ask (App-WeddingLocked). It is never just greyed out, and its name stays readable.
- **Asking for changes asks what.** One tap opens "What should change?", and the answer goes to the team as the client's comment on that version.
- **A slow start says so.** After 600 ms with no answer the app shows its name and "Opening AMPM…", never an empty page.

## 2. The team's Home

Home shows each person their own work and nothing empty (`features/dashboard/team-home.tsx`, D-355). Top to bottom:

- **What comes first**: up to three things that want doing now, the first on the page's one ivory card with its button, the others on panels. Side by side from 1024, one under another below that. With nothing to do, a panel says everyone has an answer, and only when every list could be read.
- **The figures** of the lists they look after, each a number in the display face with a label and one plain note: one line between two hairlines from 1024, even rows below that. They stay at nought, so the line keeps its shape. A late one says so in gold words.
- **The parts**, each only while it holds something: the next 14 days, what is late, money due, their own tasks, who else waits. Two columns from 1024; if one side is empty the other has the page.
- Whoever works on their own weddings has their tasks first, before who waits.
- **A new colleague's first time** (`features/help/welcome-card.tsx`, D-476): one card above everything else says their role, one thing to start with and its button, and what each of their places is for. "Got it", or the first task itself, puts it away for good on every device. It stands on the ivory card. **Help** has the same later, with every page they may open and a line for each (`help-screen.tsx`): under Settings at a desk, under Menu on a phone. A new page of the team's menu gets its line in `page-lines.ts`; a test says so when one is missing.

A read that failed says so in its place and keeps saying so while it is asked again (`lib/use-failure.ts`): React Query forgets the error at each try, and the page would blink.

## 3. Movement

- **In the phone app the tab bar stays still while the pages move beneath it** (D-331). Each page still hands `<AppTabBar />` to its `Screen`, which keeps the room for it; `TabBarDock` draws the one bar over the stack. For a page without a bar (a hotel, a chat) it slides below the edge in 200 ms, and it comes back up in 320 ms.
- **How a page moves says how it was opened** (`usePageMotion`). One that opens over another slides in from the side and back out, as the phone itself does. One that takes another's place (a tab, the menu, a record's own tabs, signing in or out) crosses over in 200 ms where it stands (Android's own fade takes 150). A new page needs nothing of its own: `router.push` slides, `router.replace` and `useAreaNavigation` cross over. In a browser pages don't move.
- Everything else is a fade of 200 ms from `motion.ts`, and nothing bounces. With Reduce Motion on, all of it jumps to the end state.

## 4. Words

- Sentence case everywhere. Short, plain and in the second person: "Four things need your yes".
- Titles say what is true, not what the page is called: "Seven to answer", not "Hotel requests queue".
- A button says what will happen: "Send version 1 to Ananya", not "Submit".
- An error names the fix and what was kept.
- An empty box looks empty. Its grey text says what to do, "Choose a date", or that it is an example, "e.g. 300". On the boards some boxes are filled in: "12 Feb 2027" or "300" in an empty one reads as an answer already given. ESLint refuses a hint that is a number, an address or a name without its "e.g.".
- A page someone can't open is not an error: it says "This isn't open to you", or what opens it ("See plans"), and never offers to try again. The menu leaves out what the server would refuse, and an address on the other side of the app goes to the person's own home (D-266).
- To a client it is an "enquiry" and a "saved hotel", never a request or a shortlist.
- Commas, not middots; no arrows typed in the words. How days, money and times are written is in [dusk.md](dusk.md#8-words).
- Copy defaults live in `packages/ui/src/copy.ts`.

## 5. Rules that don't move

- A client screen never shows a cost, a margin or an internal note, and the server never sends one. A change of look changes nothing in the API or the permission matrix.
- Never colour alone: a word is always there.
- Touch targets are at least 44.
- Large text is never cut. Once the phone's text is at an accessibility size (`useLargeText()`), a row's words run on, a button's label takes a second line, and what stands beside a title or a name goes under it.
- Headlines are set tighter than their letters are high, and a phone cuts what stands outside the line: iOS the heads of f and d, Android the feet of g and y. `Text` gives them the room by itself (`with-letter-room.tsx`), so headlines go through `Text` only.
- On a page that opens on a picture, a dark strip stands behind the phone's clock once the page is scrolled, so the time and the battery can be read over an ivory card. `Screen` does this. However tall, a pop-up stops below the clock: up there iOS keeps every touch to itself, and its cross could not be pressed. `Sheet` does that.
- The phone's keyboard never covers the box being typed in, nor the button under it, on a page or in a pop-up, on iOS and on Android. `Screen` and `Sheet` do that through one rule, `keyboardAvoidance`. iOS leaves a box of several lines where it is, so `Sheet` and `Screen` scroll to it and along with it as it grows (`useTypedFieldInView`). With a footer the keyboard makes the list shorter. Without one iOS makes the room inside the page, which stays as tall as it was, so the page works out what the keyboard covers: the room is never made twice. The phone itself scrolls to the box alone, so a button that stands on the page, not in a footer, would stay covered: **put a `FormArea` round the form's boxes and its button**, and the page goes on to that button. What shows is the box with its label and all that follows it down to the button; where that is more than the keyboard leaves room for, the box alone. A pop-up without a footer is one such form by itself, so it needs nothing.
- A pop-up has one view with `accessibilityViewIsModal`, round all but its scrim. iOS reads only the innermost one in a window: a second, on the panel alone, hid the toast beside it from VoiceOver. The iPhone simulator shows this and component tests don't.
- In a browser a page has one title (`hero`, `display` or `title`, level 1), its parts are `heading` (level 2) and what is in a part `subheading` (3); `Text` says the level by itself. A part drawn as large as a title takes `aria-level={2}`, and a figure in one of these sizes `accessibilityRole="text"`, or it is announced as a heading.
- Everything works with a keyboard. The first Tab offers the way past the menu; a page that opens has the focus on its title, and Back returns it to where it was. Tabs and choices are one stop of the Tab key, the arrows go through them and Enter or Space chooses: put `{...useArrowKeys("radio")}` on the View round a new group. The days of a `Calendar` have theirs.
- Every text and background pair is 4.5:1 or better. `pnpm tokens:build` fails otherwise, inside every scope, on obsidian, on ivory and on gold; a focus ring and what must be seen are 3:1.

### In the code

**A part that takes a scope when it is chosen names one when it isn't, too**: `isOn ? "on-paper bg-surface" : "on-night bg-surface-inset"`, with the surface it already stands on. On a phone NativeWind throws a view away and makes it again when its first scope arrives later. VoiceOver loses its place on it, and a development build stops on a red screen ("Couldn't find a LinkingContext context"). A part that stands on cards of several colours names none in any state, and takes the card's: the count's `Badge` does, or it would be gold on a gold card.

Where a part takes a scope in some states and must keep the card's colours in the others, give it `scope-ready` in every state: `cn("scope-ready", isOn && "on-paper bg-surface")`. The class sets a variable that no colour reads, so the view is ready for its first scope and nothing looks different. `Button`, `Card` and the sign-in form carry it already, so a `variant` or a `tone` may change while the part is on the screen. Naming `on-night` instead changes colours: a gold button on a gold card would turn gold on gold.

**A colour read in JavaScript does not follow a scope.** `colors[…]` stays ivory on an ivory card, so icons, spinners, placeholders and cursors take their colour through a class (`<Icon name="check" className="text-primary" />`).

**Tints.** A colour takes an opacity step from `packages/tokens/src/opacity.ts` (`bg-primary/8`, `text-primary/70`); any other `/n` makes no CSS. After ESLint, `packages/ui`, `apps/mobile` and `apps/web` run the class audit (`packages/config/tailwind/class-audit.mjs`), which fails on a class that is not generated on the web or on native: a typo, a retired token, a missing step.

## 6. Sixteen things that slowed people down

The design before this one found them, and a screen isn't done until its fix is in.

**For couples and guests**

| # | Before | Now |
|---|---|---|
| 1 | Saying yes to ₹70 lakh was one tap | A page before it shows the deposit, the dates and how to back out |
| 2 | "Ask for changes" went nowhere | It asks what's wrong, takes a photo and goes to a named person |
| 3 | Vendors had no price | Price first, two side by side, and an undo after skipping one |
| 4 | Approvals said when they were sent | Each says when to answer by; the soonest is first |
| 5 | The browser menu hid things under "More" | Requests has its own place; the rest sits under Wedding |
| 6 | Asking about a hotel took several steps | One page, already filled in from the search |
| 7 | No signal meant an empty app | The programme, files and guest numbers still open |
| 8 | A broken guest link was a dead end | One button sends a fresh link to the number the family gave |

**For the AMPM team**

| # | Before | Now |
|---|---|---|
| 1 | Home treated everything as equal | It opens with what's late, then your own list for today |
| 2 | Chats sat low in the menu | Inbox and Hotel requests are at the top with counts, longest wait first |
| 3 | A lead card didn't say what to do next | Each has its next step, and is marked when it goes quiet |
| 4 | Our cost sat in plain sight beside the client's price | It's in the dashed panel with the lock, and "See what Ananya sees" checks before you send |
| 5 | A hotel could go live with uncleared photos | The switch stays locked until they are cleared |
| 6 | 342 guests, one at a time | Pick many, then remind, call or hand over in one go |
| 7 | Changing wedding meant starting again | The wedding's name stays on top; tap it to switch, and the tabs stay put |
| 8 | Blank screens when something was empty or broke | Six ready answers, each with a way forward |

## 7. Layout, and building a screen

| Window | The team | A client in a browser | Which hook |
|---|---|---|---|
| Under 768 | Docked `TabBar`, one column | Docked `TabBar`, one column | |
| 768 to 1023 | The places at the left, a place's pages as chips over the page | Top navigation, columns where two fit | `isWide` |
| 1024 to 1279 | The same, with the laptop boards | The laptop boards | `isDesktop` |
| 1280 and up | The places, then a place's pages in a list | The laptop boards, 1440 at most | |

- Every screen is a `Screen` with a `ScreenHeader`. `width="wide"` is a page, `"split"` a page in columns, `"content"` (768) one form or one reading column, `"bands"` a page read from top to bottom. The screen takes its side gaps from the navigation around it.
- Panels stand side by side through `PageColumns`, `Columns`, `Grid`, `SplitPane` and `MasterDetail`, never a screen's own `lg:flex-row`.
- The menu shows only the areas the person's role grants. The server still refuses the rest.

Building one:

1. Find its board in [SCREENS.md](../../reference_docs/design/dusk/SCREENS.md) and read the exact values from the HTML.
2. Compose the parts in [dusk.md](dusk.md#4-parts-packagesui). A variant before a part; a token before a value.
3. One ivory card and one gold action. Rows for whatever repeats.
4. Loading, empty, error and offline, with the shared parts; targets of 44; a visible focus ring.
5. Look at it at 390, 768, 1024 and 1440 beside the board, with the text at 200%, and on a phone at its largest ordinary and an accessibility text size.
