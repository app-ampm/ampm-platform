# Festival Night: the AMPM design system before Dusk

> **Replaced by [Dusk](dusk.md)** for colour, type, shape, parts and pictures (sections 1 to 6 and 9). What stays in force until step 18 of the rebrand moves it: section 7 (movement), section 8 (behaviour and navigation) and "The team's Home" in section 1. Where those name a colour, an arch, a garland or the moon, read dusk.md instead.

Festival Night is Peacock Night turned up. The four approved colours stay. They now fill whole cards instead of tinting glass, four wedding colours join them, and headlines move to a typeface with some weight.

**Status:** built (D-259), waiting for AMPM's approval before it goes live. The approvals needed are in [BUILD-PLAN.md](../../reference_docs/design/festival-night/BUILD-PLAN.md#before-you-start-ampm-says-yes). The guide it replaces is in [archive/peacock-night.md](archive/peacock-night.md).

**What wins when two sources disagree:** the token files, then this document, then the boards. The boards were drawn by hand, so their sizes wander by a pixel or two. The known differences are [listed at the end](#9-where-a-board-and-this-document-differ).

## 1. Colour

### The four approved colours

| Name | Hex | Class | Used for |
|---|---|---|---|
| Midnight | `#0E1534` | `bg-surface` | The night behind everything, and text on light colours |
| Pearl | `#F1EBDD` | `text-primary`; the fill of a paper card | Text on night. As a card, anything people read or decide on |
| Gold | `#DDB861` | `bg-brand` | The one main action on a screen, and what needs you |
| Peacock | `#17968F` | `bg-highlight` | Where you are: the active tab, the selected segment |

Peacock was `#138A85`. The new value is slightly lighter, so midnight text on it reads at 4.9:1 instead of 4.25:1. If AMPM agrees, that closes the open contrast decision, D-077.

### Their supports

| Name | Hex | Class | Used for |
|---|---|---|---|
| Night card | `#1A2350` | `bg-surface-elevated` | Lists, navigation, quiet cards. Solid, in place of glass |
| Night edge | `#2A3570` | `bg-surface-inset`, `border-subtle` | Tracks, dividers, a row inside a night card |
| Deep peacock | `#0B5F63` | `bg-highlight-deep` | What is settled: approved, holds 420, done. Pearl text |
| Pale gold | `#F6E3B4` | `bg-waiting` | Waiting on someone else. Midnight text |
| Pearl shade | `#E3DAC5` | `bg-surface-inset` on paper | Quiet chips and rules on paper |
| Field | `#FFF9EA` | `bg-field` on paper | Form fields, and a card inside a paper card |

### One colour for each function

| Function | Hex | Class | Text on it |
|---|---|---|---|
| Mehendi | `#8DB33F` | `bg-function-mehendi` | Midnight |
| Haldi | `#F59E1B` | `bg-function-haldi` | Midnight |
| Sangeet | `#C81B62` | `bg-function-sangeet` | Pearl |
| Wedding | `#F0532D` | `bg-function-wedding` | Midnight |

- The colour follows a function everywhere: the couple's app, the team's cue sheet, the guest's reply, the admin table.
- The function's name is always printed beside it.
- None of the four ever means an error, a warning or a status.
- A function that isn't one of the four (a welcome dinner, a reception) uses deep peacock with pearl text.

### The mark beside a dish

`FoodMark` draws the mark food in India carries, in a square: a dot in `#3E6B2B` (`food-veg`) for a vegetarian dish, a triangle in `#A62B18` (`food-non-veg`) for one that is not, on cream so that it reads on any ground. The boards draw a dot for both; the triangle has been the mark since 2021, so that nobody needs to tell red from green. The two colours are used for nothing else, and a screen reader hears "Veg" or "Non-veg" (D-379).

### Paper and the other coloured cards

This is the idea the rest depends on. A coloured card carries a **scope** class that re-points the colour variables for everything inside it:

```tsx
<View className="on-paper bg-surface rounded-3xl p-6">
  <Text variant="heading">Raj Niwas Palace</Text>   {/* midnight, by itself */}
  <Text tone="muted">Checked 2 Nov</Text>           {/* #4A4E66, by itself */}
</View>
```

Components keep writing `text-primary` and `text-muted`. They never ask which card they are on.

| Scope | Card | Text inside | Main button inside |
|---|---|---|---|
| `on-paper` | Pearl | Midnight, muted `#4A4E66` | Gold, midnight text |
| `on-gold` | Gold | Midnight, all one strength | Midnight, pearl text |
| `on-peacock` | Deep peacock | Pearl, all one strength | Gold, midnight text |
| `on-mehendi`, `on-haldi`, `on-wedding` | The function's colour | Midnight | Midnight, pearl text |
| `on-sangeet` | Sangeet | Pearl | Pearl, midnight text |
| `on-night` | A night card inside any of these | Back to pearl | Gold, midnight text |
| `on-day` | None: it is the ground under the team's pages, below | Midnight, muted `#565A72` | Gold, midnight text |

Always pair the scope with `bg-surface` on the same element. Checked in this repository: the scopes work through NativeWind's native runtime, on the same element, nested, and undone by `on-night`. The proof is [code/surface-scope.proof.test.tsx](../../reference_docs/design/festival-night/code/surface-scope.proof.test.tsx). They have not been seen on a real phone yet.

### The team's light ground

Every page stands on night, but for the team's own once they have the new look: those stand on **day** (D-352). It is on behind the same switch as the team's new menu (D-350). Clients, families, demo visitors and hotels keep midnight everywhere, and so does "What clients see", which shows the team the client's own page.

| On day | Hex | Class |
|---|---|---|
| The page | `#FFFDF8` | `bg-surface` |
| A card of the page (night's own card) | `#F6F1E6` | `bg-surface-elevated` |
| A track, a chip, a row inside a card | `#E9E1CF` | `bg-surface-inset`, `bg-track` |
| A field, a search box, the page's own button | `#FFFFFF`, with a line | `bg-field` |
| A paper card, gold, peacock, the functions | As on night | As on night |
| Links, today's ring, the focus ring | `#0B5F63` | `text-accent`, `border-accent`, `focusRingStyles` |

- A screen changes nothing for it. `PageGround` puts the scope under the page (`navigation/pages-frame.tsx`), `useGroundAt()` says which address has it, and the classes inside follow.
- A part asks `useGround()` only where a class cannot follow: a card of the page's own set by hand takes `groundScope[useGround()]`, never `on-night`. `on-night` on such a page is a midnight card, which only a toast, the picture viewer, the strip behind the phone's clock and the offline strip are.
- **The chosen card in a list has a line on day** (`<Card selected>`): paper beside a card of the page is one light tone beside another.
- A toast is midnight there, since paper would be lost. The narrow menu and the phone's bar are midnight; the page list and the row of chips are paper.
- The phone's clock is midnight on day and white over a picture (`ClockOverPicture`) or the offline strip.
- The iPhone's keyboard is light on day (`Input`, `ChatComposer`); the app's own is dark.
- The offline strip is a paper pill with midnight all round it, at every width: the team's menu is paper too.
- The device remembers which ground the person had last, and only that, so the next visit opens on it before AMPM says who is signed in. Signing out forgets it.

### The team's Home

In the new look Home shows each person their own work and nothing empty (`features/dashboard/team-home.tsx`, D-355). Top to bottom:

- **What comes first**: up to three things that want doing now, the first in gold with the page's one midnight button, the others on paper. Side by side from 1024, lines on one card below that. With nothing to do, a peacock card says everyone has an answer, and only when every list could be read.
- **The figures** of the lists they look after, each a number in Rozha with a label and one plain note: one line between two hairlines from 1024, small cards in even rows below that. They stay at nought, so the line keeps its shape. A late one turns its note red.
- **The parts**, each only while it holds something: the next 14 days, what is late, money due, their own tasks, who else waits. Two columns from 1024; if one side is empty the other has the page.
- Whoever works on their own weddings has their tasks first, before who waits.
- **A new colleague's first time** (`features/help/welcome-card.tsx`, D-476): one card above everything else says their role, one thing to start with and its button, and what each of their places is for. "Got it", or the first task itself, puts it away for good on every device. It stands on paper, not gold: gold is for who waits. **Help** has the same later, with every page they may open and a line for each (`help-screen.tsx`): under Settings at a desk, under Menu on a phone. A new page of the team's menu gets its line in `page-lines.ts`; a test says so when one is missing.

A read that failed says so in its place and keeps saying so while it is asked again (`lib/use-failure.ts`): React Query forgets the error at each try, and the page would blink.

**A part that takes a scope when it is chosen names one when it isn't, too**: `isOn ? "on-peacock bg-surface" : "on-paper bg-surface-inset"`, with the surface it already stands on. On a phone NativeWind throws a view away and makes it again when its first scope arrives later. VoiceOver loses its place on it, and a development build stops on a red screen ("Couldn't find a LinkingContext context"). A part that stands on cards of several colours names none in any state, and takes the card's: the count's `Badge` does, or it would be gold on a gold card.

Where a part takes a scope in some states and must keep the card's colours in the others, give it `scope-ready` in every state: `cn("scope-ready", isOn && "on-paper bg-surface")`. The class sets a variable that no colour reads, so the view is ready for its first scope and nothing looks different. `Button`, `Card` and the sign-in form carry it already, so a `variant` or a `tone` may change while the part is on the screen. Naming `on-night` instead changes colours: a gold button on a gold card would turn gold on gold.

**A colour read in JavaScript does not follow a scope.** `colors[…]` stays pearl on paper, so icons, spinners, placeholders and cursors take their colour through a class (`<Icon name="check" className="text-primary" />`).

**Tints.** A colour takes an opacity step from `packages/tokens/src/opacity.ts` (`bg-primary/8`, `text-primary/70`); any other `/n` makes no CSS. After ESLint, `packages/ui`, `apps/mobile` and `apps/web` run the class audit (`packages/config/tailwind/class-audit.mjs`), which fails on a class that is not generated on the web or on native: a typo, a retired token, a missing step.

### Which card for what

| Card | When |
|---|---|
| **Paper** | Something to read closely or decide on: a proposal, a table, a form, an approval, a price |
| **Night card** | Something to pass through: a list row, a chat bubble, a filter, navigation |
| **Gold** | The one thing that needs you now. At most one on a screen |
| **Deep peacock** | Good news or a settled fact: "Holds 420, so your 300 fit" |
| **Function colour** | That function's card, header or cue. Nothing else |
| **Dashed** | Money and notes only the team sees. Staff screens only |

Rough share of a screen: night 55%, paper 30%, colour 15%. If a screen is all night cards it looks dull again. If it is all paper it stops being Festival Night.

## 2. Type

| Typeface | Class | Used for |
|---|---|---|
| **Rozha One** | `font-display` | Headlines, names of people and places, big numbers. 20px and up, one weight, never bolded |
| **Manrope** | `font-sans-*` | Everything read or pressed |
| **Noto Sans Devanagari** | none of its own: it follows Manrope in `font-sans-*` on the website | Hindi to read, on the guest pages alone (D-371). Headlines keep Rozha One, which draws Devanagari |
| **Gilda Display** | `font-quote` | The AMPM wordmark and quotes, nothing else |

| Text variant | Phone | Desktop | Face |
|---|---|---|---|
| `hero` (website, sign-in) | 46 | 64 to 88 | Rozha One |
| `display` (page title, portal) | 38 | 52 | Rozha One |
| `title` (screen title) | 34 | 42 | Rozha One |
| `heading` (card title) | 23 | 26 | Rozha One |
| `stat` (countdown, big number) | 36 to 66 | 44 to 92 | Rozha One |
| `subheading` (row title) | 16, weight 700 | 16 to 17, weight 700 | Manrope |
| `body` | 15 to 16, weight 500 | 16, weight 500 | Manrope |
| `bodySmall`, `label` | 14, weight 500 to 700 | 15, weight 500 to 700 | Manrope |
| `caption`, chips | 13, weight 700 | 13 to 14, weight 700 | Manrope |
| Tab labels | 12, weight 600, 800 when active | n/a | Manrope |

- **Nothing smaller than 13**, except tab labels and count badges at 12.
- **No small capitals.** A label over a title (`eyebrow`) is sentence case, 14, weight 600, muted. Dates too: "12–14 Feb 2027", not "12–14 FEB 2027".
- Data keeps `tabular-nums`.
- In a price at headline size, set the ₹ in Manrope 700 at 0.8 of the size. Rozha One's own ₹ is too heavy beside the figures.

## 3. Shape, space and depth

- **Solid cards.** No blur, no glass, no rim, no glow behind the content, no shadow. A card is told from the background by its colour.
- **No outline on a night or paper card.** Outlines are for the secondary button, a field, a checkbox and the dashed panel.
- **Radii:** paper card 32 on a desktop (new token `3xl`, `2rem`) and 24 on a phone (`xl`); night card 28 (`2xl`) and 24; fields and small tiles 16; checkbox 9; buttons, chips, tabs, search and segmented controls stay pills.
- **Padding:** paper card 22 × 28 on a desktop, 16 to 18 on a phone. Night card 20 × 24, and 12 × 14 for a row. Dashed panel 18 × 24, and 12 × 16.
- **Between cards:** 18 to 22 on a desktop, 12 to 16 on a phone. Phone gutter 18, admin 32, portal 40.
- **Rules inside a card:** 1px `border-subtle`. Rows 50 to 58 tall.

## 4. The three signatures

**The arch.** A cusped arch frames a hotel, a function or a day. `archPath(width, height, { cusps })` in [code/shapes.ts](../../reference_docs/design/festival-night/code/shapes.ts) returns the outline: 4 cusps for pictures, 3 for marks under 50 wide. Gold edge on midnight, pearl edge on a colour, 3px. In a table a small filled arch in the function's colour stands beside its name.

**The garland.** Progress you can count: the RSVP steps, the checks before going live, an enquiry's steps. One marigold for each step, done ones in colour. `garland(steps, done, width)` in the same file gives the positions, and `art/marigold.svg`, `marigold-dim.svg` (night) and `marigold-dim-light.svg` (paper) are the flowers. Give it the accessible name "3 of 7 done". Ten steps at most; above that use a bar.

**The moon.** The countdown to the wedding, a pearl disc with the number in it. Once per wedding, on its home screen.

### Pictures

The 31 illustrations in [art/](../../reference_docs/design/festival-night/art/) replace the striped placeholders. They stand in until a hotel has a photo AMPM is cleared to use, and a real photo always wins.

| Picture | Stands for |
|---|---|
| `lake`, `fort`, `beach`, `hills`, `backwater`, `aravalli`, `haveli`, `garden`, `ganga`, `dunes`, `coffee` | A place, or a hotel in it |
| `mehendi`, `haldi`, `sangeet`, `wedding` | A function |
| `thali`, `invite`, `photo` | A menu, an invitation, photography |
| `sky`, `sky-wide`, `home-front`, `wide-front`, `toran`, `toran-wide`, `peacock`, `feather` | Backdrops and trims |

- Choose the picture from the hotel's destination, so the same hotel always gets the same one: Udaipur `lake`, Jaipur and Jodhpur `fort`, Goa `beach`, Mussoorie `hills`, Kerala `backwater`, Jaisalmer `dunes`, Rishikesh `ganga`, Coorg `coffee`, anything else `haveli`.
- A wide card shows a slice of a drawing, from its middle. The haveli is held from its top (`Artwork` does it), because its middle is a wall between two strips of plain sky.
- Never caption one with a hotel's name as if it were a photo. The accessible name is "Illustration of Udaipur".

## 5. Parts (`packages/ui`)

Open [Guide-Parts](../../reference_docs/design/festival-night/screens/pictures/Guide-Parts.jpg) beside this table.

| Component | What it is |
|---|---|
| `Card` | Tones: `night` (default), `paper`, `gold`, `peacock`, `mehendi`, `haldi`, `sangeet`, `wedding`, `flat`, `internal`. Each coloured tone is its scope plus `bg-surface`. `flat` is `bg-surface-inset` |
| `Text` | Variants and sizes from section 2. New tones `accent` (links, the emphasised word: gold on night, deep peacock on paper) and `alert` (late, refused, wrong). `tone="brand"` becomes `accent`, because gold text can't be read on paper |
| `Button` | 52 tall (`sm` 44), 20 sideways, Manrope 700 at 16. `primary` `bg-brand text-brand-ink`. `secondary` transparent with a 1.5px `border-strong`. `highlight` (mark done, approve) `bg-highlight-deep`, pearl text, a tick. `ghost` text only, `link` underlined. `ink` is midnight on paper, for a second action beside the gold one; `here` is peacock, for where you are; `night` and `paper` draw a solid button in that card's colour. 60 and up on the live console |
| Disabled `Button` | A dashed 2px `border-field-edge` and muted text **that says what would open it**: "Go live opens at 10 of 10" |
| `StatusChip` | 28 tall, 12 sideways, 13 weight 700, **always an icon and a word**. Treatments in section 6 |
| `Badge` | Gold with midnight figures. On the active rail or nav item, midnight with gold figures |
| `Input`, `Select`, `DateInput`, `DateRangeField` | Cream `bg-field` on every ground, 1.5px `border-field-line`, radius 16, 50 tall (56 on a guest page), text 16 weight 600, label above at 15 weight 700. A search box stays a pill: `look="search"`. `look="bar"` and `look="row"` stand inside a filter bar or a table row. A press anywhere on the field, its icon and label included, starts typing |
| `PhoneInput` | A mobile from any country (D-442): the country's code with a small arrow and a rule after it, then the number, in one `Input`. The code opens the countries in a sheet with a search box; a number pasted with its code moves the field to that country. India stands there first |
| `DateInput` | A date is chosen from the calendar its button opens, or typed the way anyone writes one ("12 Feb 2027", "12/2/2027"), and reads back as "12 Feb 2027" (D-273). `earliest` and `latest` are the days it offers |
| `TimeInput` | A time of day, typed the way anyone writes one ("7.30 pm", "1930") and read back on the 24-hour clock as "19:30" (D-314) |
| `Calendar` | A month of days, 44 tall, with the months either side: the chosen one deep peacock, today ringed, a day that can't be chosen struck through |
| Field error | An icon and one line under the field that names the fix, in `text-alert`. The border turns `border-alert`. What was typed stays |
| Focus | A 3px ring, 2 away. **Midnight on paper and on light colours, gold on night** (`border-focus` does this by itself) |
| `Checkbox` | 26 to 28, radius 9. Ticked: deep peacock, pearl tick. Empty: 2.5px `border-strong`. `hideLabel` for a row that prints the words itself; `strikesWhenTicked` for a line of a list to work through (D-319) |
| `Toggle` | 52 × 32. On: `bg-highlight-deep`. Off: `bg-field-edge`. Pearl knob (`bg-highlight-deep-ink`) |
| `SegmentedControl` | `variant` is `pill` (default, a track), `tabs` (no track, the active one pearl) or `nav` (the pages of an area, where only the one you are on has a fill). On night: a night-card track, the active part peacock with midnight text. On paper: a pearl-shade track, the active part midnight with pearl text. `scrollable`: a long strip scrolls sideways, keeps the open tab centred and shows a round arrow at each end that hides tabs (D-263) |
| `ScrollRow` | A row of chips or tiles longer than the window, with the same round arrow at each end that hides some. From 768 a row of chips wraps instead |
| `FilterChip` | 48 tall. Off: night card, pearl text. On: pearl, midnight text. The count sits inside it, muted. That is `kind="view"`; `kind="filter"`, for several on at once, turns peacock with a tick. `of` gives a function's chip its own colour while it is on, and a view shows the function's mark while it is off |
| `ChoiceTiles` | One of a few in a form, all in sight: tiles of equal width, each a word with a drawing over it or two or three words under it (Team-Incident). Off: one step in. On: the text’s own colour, as a view’s chip. A radio group with a label, a line of help and an error |
| `DataTable` | On a paper card. Header 15 weight 700 muted, in sentence case. Cells 16. Rows ruled in pearl shade. Money right-aligned. A cell with a button of its own says so (`holdsControl`), and stands beside the row's press, never in it. In the apps the lines take the card's measured width, so a name that wraps makes its row taller (D-321) |
| `InternalPanel` | Label "Only the team sees this" in `text-internal-ink`, with an eye-off icon. On night `#2B2A33` with a dashed gold edge; on paper `#FBF1D3` with a dashed `#9A7420` edge. In a table or a list, each internal figure sits in its own small dashed box: `InternalFigure`, in a `DataTable` column marked `internal`, whose heading carries the closed eye. Where there is no heading, as in a phone's list, the box says what it is: "Our cost ₹8,20,000, 18% margin" (D-323). With `look="page"` the label stands alone over a list or a figure that is internal as a whole, on a page of the team's new look, and the amounts under it are plain (D-363) |
| `TabBar` | **Docked**: the full width, night card, 26 radius on the top corners only, 88 tall with the home indicator. Every tab has an icon and a label. The active icon sits in a 52 × 32 peacock pill, which doesn't slide between tabs. At most five tabs. In the phone app there is one bar over all the pages, and it stays still while they move (§7) |
| `NavRail` | 268 wide, night card (midnight itself beside the team's light pages, `tone="surface"`), edge to edge, no gap around it. Items 46 tall. The active item is a peacock pill; its sub-pages list under it. Folded it is 80 wide: each icon with a short name under it and its count, and a button that opens the whole menu over the page. Longer than the window, it shows an arrow at each end that hides rows |
| `PageList`, `PageChips` | A place's pages in the team's new menu: a column beside the places, with their groups and a button that hides it, or a row of chips over the page. Both are paper. The open page is on the lighter field in the column and on peacock in the row; counts are gold (D-350, D-352) |
| `Drawer` | The whole menu over the page from the left, on a scrim; it closes on a choice, the cross, the scrim or Escape |
| Client top navigation | A night-card pill in the middle with icons, the wordmark left, chat and the avatar right. With a wedding, Requests is its last place, the avatar opens the account and counts the notices, and between 1024 and 1199 the names stand without icons (D-320) |
| `Stepper` | For up to ten steps use the garland. The numbered stepper stays for forms: done peacock with a tick, now gold, next night edge. `orientation="bars"` draws thin bars and `"inline"` one line |
| `ProgressBar` | 8 tall. `highlight` on night, `highlight-deep` on paper. A readiness count is ten small bars and "8 of 10" |
| `Callout` | Solid: `info` pearl shade on paper or night card on night, waiting `bg-waiting`, needs you gold, good deep peacock |
| `OfflineBanner` | A paper pill. Say what is safe first: "3 updates saved on this phone". While AMPM can't be reached, one line of it stands above every screen ("No signal. What's open stays open."), a thin bar from 768 up; on a phone that keeps weddings it says since when and what is safe ("No signal since 14:05. 3 updates saved on this phone."), and with a signal it stands only while updates are still being sent (`cloud-check`) or one wasn't taken (`alert-circle`), with a way to the list on the person's own page (D-414); a page with nothing to show says so with `OfflineState`, and one already open stays as it was |
| `EmptyState`, `ErrorState`, `OfflineState`, `Skeleton` | See [Admin-States](../../reference_docs/design/festival-night/screens/pictures/Admin-States.jpg). Each says what happened, what is safe and what to do next. Skeletons are night edge on night, pearl shade on paper, the size of what's coming |
| `Sheet`, `Toast` | Paper; a toast over the team's light pages is midnight. Sheet radius 32 on its top corners. A toast is never drawn on a sheet: a tall one stops 8 below it |
| `PhotoPlaceholder` | Draws an illustration by `scene` |
| `Avatar` | 42 to 48, `2xl` on a person's own page. Gold, `highlight` (peacock) for a client, `ink` (midnight) on a gold card |
| **New: `ArchImage`** | A picture inside the arch, with an optional 3px edge |
| **New: `Garland`** | Section 4 |
| **New: `FunctionMark`** | A small filled arch in the function's colour. Always beside the name. `other`, for a function without a colour of its own, is the deep peacock (D-314) |
| **New: `FunctionArch`** | The same arch large, 81 by 120 on a phone, filled with the function's colour and holding its day and its name (D-315) |
| **New: `Artwork`** | One of the drawings, by scene. `sceneFor(destination, key)` picks it, so one hotel always has one drawing |
| **New: `PinnedPicture`** | A picture whole, with a numbered mark on each place somebody wrote about; the chosen mark is peacock. Pressing the picture gives the place, as parts of its width and height (D-337) |
| **New: `PictureViewer`** | A picture by itself over the page, whole at first; one press draws it 2.5 times as large, to look at a part of it (D-337) |
| **New: `FactList`** | A label at the left, its fact at the right, ruled rows |
| **New: `ChoiceRow`** | One answer among a few, as a row to tap |
| `Screen` | `edges="bleed"` lets a page open on a picture; `followKey` keeps the last line in sight for somebody writing at the page's foot, over the keyboard too (D-320); `footerTone` is `night`, `cream` or `paper` (a card to write on) |
| **New: `FormArea`** | A `Stack` round a form whose button stands on the page: its boxes and that button. While one of its boxes is typed in, the page keeps the button above the phone's keyboard too (D-376). Several on one page are fine. `showsFromTop` is for a form with something to read above the box, as every sign-in page has |
| `ChatComposer` | `look`: `bar` (client chat), `pill` (inside a card), `paper` (the team on a phone), `desk` (the team at a desk, two lines with tools and a named Send). `label` names the field where it writes something else, as a note for the team (D-321) |
| `ListItem` | `tone`: `night` or `paper` for a card of its own, `flat` or `plain` inside one |

Parts the apps' screens share, in `apps/mobile/src/components`: `Panel` (a card with its heading and one thing at the right), `FactRows` (label and fact, `isStacked` in a narrow column), `ActionBanner` (the gold card with its one button), `ArchLinkCard`, `SearchField`, `ContactButtons`, `BackLink`, `PicturePage` (a phone page that opens on a drawing, its words on a sheet of paper, night or a function's own colour, which runs on under the tab bar), `HotelPhoto`. `useWindowClass()` says which layout a screen takes, and `KeepState` (`src/lib/kept-state.tsx`) keeps what is half typed when a phone turns.

The website uses the same recipes through `@ampm/ui/styles`, so every recipe stays plain classes.

### The website's form fields (`packages/web-forms`)

The site's forms (the contact form, the hotel information form) are plain DOM fields on the same recipes (D-175, D-190 §5). Open [Hotel-3-Section](../../reference_docs/design/festival-night/screens/pictures/Hotel-3-Section.jpg) beside this table. The hotel's form is a midnight bar over a pearl page (`on-paper`), with its sections, questions and answers on cream cards; how each field behaves is unchanged from before the redesign.

| Pattern | What it is |
|---|---|
| Every field | The label at 15 weight 700, then the cream box of `Input`, then one line: the help, or the error with its icon in `text-alert` |
| `PhoneField` | The kit's `PhoneInput` on the website: what is pressed on the code is the browser's own list of countries. The hotel form keeps `MobileField`, "+91" alone |
| `NumberUnitField` | One box: the number as typed, a rule, then a native list of units (sq ft, m²) with its own name. Both carry the field's error or help |
| `ChoiceSegments` | `look="solid"` is one track (the request switch), `soft` separate pills (Yes, No, Depends), `outline` pills with a border on a public page. `clearLabel` adds a ghost "Clear" once answered, which puts focus on the first pill. `description` says between the question and the pills what each answer means; such a question is never answered beforehand |
| `RepeatableFieldsets` | One card for each row, named by its legend, which the row's own name renames, with a small picture before it where the row has one (`renderMark`). "Remove" is named after the row; "Add" gives way to a quiet line at the cap. Focus goes into a new row's first field, or after a removal onto the row that took its place, and a polite region says what was removed |
| `ChipGroupField` | `FilterChip` pills for several answers, 44 to press, in a named group; Other is last and opens a field for its words. A chosen value the list no longer has stays as a chip until it is unticked |
| `ReadOnlyFields` | Makes the fields inside read-only together: the words stay selectable, while lists, ticks and chips are switched off and Clear, Add and Remove are not offered. What was typed and not saved stays, to copy into a correction |
| `FileSlotField`, `FileItem` | An upload question: what it takes, its files, then "Choose files". A file is a row with its picture or name, its size, a `StatusChip` saying where it stands and a deep peacock bar while it is sent; a refusal gives its reason in `text-alert` and offers Try again only where that may help |

A section says when it was last saved in a polite line at its foot. A colleague's newer save shows a gold callout with "Keep mine" and "Take theirs"; a form that is with AMPM shows its answers to read, under a callout that says so.

## 6. Status

| Meaning | `tone` | Looks like | Icon | Example |
|---|---|---|---|---|
| Settled, verified, done | `success` | Deep peacock, pearl text | check | "Holds 420", "Checked 2 Nov" |
| Waiting on someone else | `warning` | Pale gold, midnight text | clock | "Asked hotel" |
| Needs you, late, blocked | `danger` | Gold, midnight text | clock or alert | "Needs your answer by 5 Jan", "26 h late", "2 blocked" |
| Old, closed | `neutral` | Pearl shade, midnight text | history | "Old rate, 14 Jun" |
| Plain fact | `info`, `brand` | `bg-surface-inset`, `text-primary` | a fitting one | "Saved", "5-star" |

Late text without a chip (a list row, a table cell) is `text-alert`: `#A62B18` on paper, `#FFCB5C` on night. That is the only red in the product, and it is text, never a fill.

## 7. Movement

- A flower drops onto the garland when a check or a decision is done: 300 ms.
- A function's card grows into its own screen when opened: 250 ms.
- **In the phone app the tab bar stays still while the pages move beneath it** (D-331). Each page still hands `<AppTabBar />` to its `Screen`, which keeps the room for it; `TabBarDock` draws the one bar over the stack. For a page without a bar (a hotel, a chat) it slides below the edge in 200 ms, and it comes back up in 320 ms.
- **How a page moves says how it was opened** (`usePageMotion`). One that opens over another slides in from the side and back out, as the phone itself does. One that takes another's place (a tab, the menu, a record's own tabs, signing in or out) crosses over in 200 ms where it stands (Android's own fade takes 150). A new page needs nothing of its own: `router.push` slides, `router.replace` and `useAreaNavigation` cross over. In a browser pages don't move.
- Everything else keeps `motion.ts`. With Reduce Motion on, all of it jumps to the end state.

## 8. How it should behave

The boards fix sixteen things that slowed people down ([Guide-Review](../../reference_docs/design/festival-night/screens/pictures/Guide-Review.jpg)). A screen isn't done until its fix is in.

**For couples and guests**

| # | Before | Now | Board |
|---|---|---|---|
| 1 | Saying yes to ₹70 lakh was one tap | A page before it shows the deposit, the dates and how to back out | App-Accept, Portal-Accept |
| 2 | "Ask for changes" went nowhere | It asks what's wrong, takes a photo and goes to a named person | App-Changes |
| 3 | Vendors had no price | Price first, two side by side, and an undo after skipping one | App-VendorPick, Portal-Vendor |
| 4 | Approvals said when they were sent | Each says when to answer by; the soonest is first | App-Approvals, Portal-Approvals |
| 5 | The browser menu hid things under "More" | Requests has its own place; the rest sits under Wedding | Portal-Home |
| 6 | Asking about a hotel took several steps | One page, already filled in from the search | App-AskHotel, Portal-Ask |
| 7 | No signal meant an empty app | The programme, files and guest numbers still open | App-Offline |
| 8 | A broken guest link was a dead end | One button sends a fresh link to the number the family gave | Rsvp-Problem |

**For the AMPM team**

| # | Before | Now | Board |
|---|---|---|---|
| 1 | Home treated everything as equal | It opens with what's late, then your own list for today | Admin-Home |
| 2 | Chats sat low in the menu | Inbox and Enquiries are at the top with counts, longest wait first | Admin-Inbox |
| 3 | A lead card didn't say what to do next | Each has its next step, and is marked when it goes quiet | Admin-Leads |
| 4 | Our cost sat in plain sight beside the client's price | It's in a dashed box, and "See what Ananya sees" checks before you send | Admin-Proposal, Admin-Enquiries |
| 5 | A hotel could go live with uncleared photos | The switch stays locked until they are cleared | Admin-Hotel |
| 6 | 342 guests, one at a time | Pick many, then remind, call or hand over in one go | Admin-Guests |
| 7 | Changing wedding meant starting again | The wedding's name stays on top; tap it to switch, and the tabs stay put | Admin-Wedding |
| 8 | Blank screens when something was empty or broke | Six ready answers, each with a way forward | Admin-States |

### Navigation

- **Admin rail:** Home, Inbox, Enquiries, a line, then Leads and clients, Hotels, Weddings, Guests, Vendors, Tasks and operations, Finance and reports, Settings. Show only areas that exist and that the person's role grants. The admin console's pages move under Settings.
- **The team's new menu** (D-350, behind the switch in Settings, Rules; the rail above is what everyone has while it is off) has two steps. The places stand at the left, 80 wide at every width from 768: Home, Inbox, Clients, Weddings, Hotels, Vendors, Money, and Settings with the person at the foot. The open place's pages stand beside them in a list from 1280, and as a row of chips over the page below that, and on Enquiries and Chats, which have a list of their own. The person can hide the list: it is a row then wherever it stood, a record included, with the button that brings it back. A place with one page has no second step. A page the menu lists has no arrow back.
- **A wedding's own pages** (D-356, in the new menu only) take the place's second step while a wedding is open: "All weddings" as the way back, the wedding's name, then Overview, Functions and People, and the rest under Design, Bookings, Money and With the family. Each person has the pages their role opens and no empty heading. From 1280 they are the list, below that the row of chips. On a phone the wedding's first page shows them as tiles under its name ("All its pages"), and each page has the row over it with the wedding's name and an arrow to the wedding. Going from one of its pages to another replaces it, so Back leaves the wedding. Requests waiting for AMPM are counted in gold; approvals the family still owes are a plain figure.
- **A list's page in the team's new look** (D-358): the title says how many, with one line about them and one gold button (`TeamListHeader`). Under it one row: the search, then what narrows the list as pills that say the choice ("Stage All", "With Everyone"; `ListTools`, `ValuePill`, `look="pill"` on `Select` and `DateRangeField`), and at its end another way to show the list. What is used less is behind Filters, which says how many are on. The table stands on the page, without a card (`TablePanel`). On a phone the search opens from a round button beside a round gold one. Leads come in order of need: calls due, new ones with nobody on them, those with no next step, then the rest; a phone has the first four with a call button each, then how far everyone is, then everyone else.
- **Weddings and vendors in the new look** (D-361) have the same row: "Show" and "Run by" for the weddings, "Work", "Status" and "Free on" for the vendors. On a phone the choice used most stays as chips, and the page opens with what is next: the nearest wedding with its picture, the vendors whose contract for their next wedding is not signed. In a table a status is plain words, and red with a warning only where somebody has to act (`StatusMark`).
- **Hotels in the new look** (D-362): "Place", "Checks" and "Status" stand beside the search, and Import and More beside Add hotel. A phone opens with up to three hotels whose rates are the oldest, with one button to check them; a hotel there is its place's drawing, its name, where it is and how it stands (`HotelPhoneRow`, on the shared `PhoneRow`), and the same row serves Rates to check, Hotel forms and Saved by clients. More holds only what there is to do, since the menu lists the pages. A table beside a card keeps a wider gap (`useGapBesideTable`), because its rows reach past its words.
- **Money in the new look** (D-363): figures stand in one line on the page, not on cards (`PageFigures`): what each is, how much, and a note that is red only when it is late. Each list has one "Show" pick (`ViewPick`: a pill at a desk, chips on a phone, or the pill on both where the names are long). A phone opens Wedding payments with the family that is late the longest on the gold card, and the list then starts at what is due next. On Plan payments a phone's row opens the record sheet itself, so the gold button is there at a desk only, where a row is picked first.
- **Settings in the new look** (D-366): each page has its title, one line of what it is for, and one search; what narrows a list stands beside the search as picks with their answer in them ("Who: Anyone"), in a row that scrolls on a phone. The Rules are one list, a line for each rule with its value and "Change" (or "See", for a rule kept elsewhere and for whoever may only read), with the kinds of rule beside it from 1280 and as chips below. The search looks in every kind. Rules with no value yet are said first, on the gold card, and only to someone who may set them. What stands beside a long list stays in the window as the list moves (`StaysInView`). On a phone the Settings list says what waits ("Six have no value yet") with a count in gold, and people, history, sent messages and files are short rows; files are rows until 1024.
- **What a role is offered** (D-368): a tab, a button or a line that asks for something shows only to who may open or do it, by the same rules as the server (`useStaffAccess`, `useHotelRecordPermissions`, `useProposalAccess`; for a change of status the engine's own `canTransition`, as `enquiryMoves` does). A reader's empty page says what will be there, not what to add; one tab alone is no strip. Home's gold card names only someone the reader can answer; who waits for a colleague stands under "Waiting for a reply".
- **A phone keeps the phone's layout** (D-475): in the app it stands upright, and its layout is the phone's however wide it is held (`isPhoneWindow` in `packages/ui`: the window's shorter side under 540). A film full screen still turns. A tablet turns freely, and has the menu at its left both ways.
- **The team's phone tabs in the new menu** are the role's own: Home, then up to three places it works in most, then Menu, which holds the other places as tiles with what More held.
- **Everything**, the Inbox's first page, has all who wait for AMPM in one list, the longest wait first, and as many as the menu's gold count. Only a chat is ever late: AMPM has set no hours for an enquiry or a request.
- **Counts:** gold when someone is waiting on AMPM (Inbox, Enquiries), or AMPM on the client (a proposal to answer, notices, answered chats), plain muted figures otherwise. The chats count where the chat opens: on its own pill from 768, on Home on a phone.
- **Staff tabs on a phone:** eight tabs don't fit; their labels touch at 390 wide today. Use at most five: the person's first four areas, then More with the rest.
- **The rail between 768 and 1199** folds to icons with their names. Its button opens the whole menu, with each area's pages, so every page is a press or two away at any width (D-276).
- **Client navigation, phone and browser:** Home, Hotels, Enquiries, Wedding, More, with chat at the right in a browser. Approvals takes the place of Enquiries once a wedding opens (D-318), and Enquiries moves under More; in a browser Requests takes More's own place then (D-320), and what was under More is behind the avatar; until then there is nothing to approve. Enquiries is locked until the plan holds it, and a demo has none: what it asks goes to Sales.
- **The hotel pages** (Search, Places, Saved) are tabs over each other at every width, so what a client kept is always a press away. The side by side lies under Saved.
- **A row that hides choices says so:** an arrow at the end that hides them, on filters, tabs and the menu.
- **Settings** holds the admin console's pages, with a list of them at the left at a desk.
- **A failure stays until it is closed.** `Toast` takes a confirmation away after four seconds and keeps a problem (`warning`, `danger`); the same problem again takes the first one's place. An answer AMPM's API did not write (a gateway's own page) reads "Something went wrong on our side. Try again in a minute.", never a number.
- **A message is over whatever is open.** A pop-up is a window above the app's, so while one is open its own window draws the toasts (`ToastLayer`): the topmost pop-up's, over a question on it too, and the page's again once it closes. The message keeps its place, stays or leaves as it would on the page, and a screen reader hears it once. A pop-up tall enough to reach it gets shorter from its top, so its title, its cross and its button stay in reach; nothing else moves. A refusal is shown once: under its field where it is printed there, else as the toast, never both. Whatever opens a `Modal` of its own ends it with `<ToastLayer isOpen={open} />`.
- **A pop-up goes with its page.** A notification, a link or the browser's Back and Forward can bring another page in front while one is open. It then closes, as a press outside it would; with something typed in it, it asks "Leave without saving?" over the new page, where "Stay here" goes back to the form as it was and "Leave it" shows the page. A filter put in the same page's address changes nothing. Pop-ups over each other go one at a time, the top one first: iOS leaves the lower of two there for good, unseen, over a page that then takes no touch. `Sheet`, `Drawer` and `PictureViewer` do all this by themselves, and the app says which page shows (`PageSheets`, `PageInFront`). Whatever opens a `Modal` of its own takes `useSheetPage` (D-398).
- **A pop-up says its name and starts where the typing does.** `Sheet` and `Drawer` give the browser's dialog their title, and with a mouse or a pad at hand a sheet opens with the focus in its first field, of any kind; on a phone it waits for a press, since the keyboard would cover the form. Closing it gives the focus back to what opened it.
- **The browser's tab names the page**, its name first ("Enquiries, AMPM"), in the menu's own words where the menu lists it (`apps/mobile/src/navigation/page-names.ts`; a test fails for a new page without one). A record's page says what it is and never whose.
- **What opens something answers the pointer.** On a computer a table's row, a list's row and a card that opens darken a little as the pointer passes over them (they lighten on night), with `pressableRowStyles` where they have no fill of their own. A table's row has its focus ring inside its edge (`shadow-halo-inside`), since the table cuts off what is outside.
- **The menu comes first by keyboard,** before the page: `AppChrome` draws the rail and the top navigation before the screens, and over them by `z-raised`. A phone's tab bar comes last, as it stands.
- **What opens a page is a link.** In a browser every area of the menu, tab, card, row and button that opens a page has its address, so it opens in a new tab and can be copied. A plain press stays in the app. What does something else, or opens a pop-up, is a button.
- **The browser's Back undoes one press,** the menu's included. A page that opens over another has an arrow to the page it came from; opened by its address, from an email or a bookmark, the arrow goes to the page it belongs to (`useBackTo`, never `router.back()` alone).
- **One press never loses what was typed.** Whatever would lose it asks "Leave without saving?" first: a `Sheet` does so by itself, a form with a page of its own through `useUnsavedPage` and `UnsavedSheet`. In a browser the menu lays the next page over the form, and Back finds it as it was.
- **Enquiries** stand longest wait first for the team: what waits on AMPM, then what waits on the hotel or the client, then what is done, newest first (`apps/api/src/modules/consultancy/enquiry-queue.ts`). One client's own, on their list and on their account's page, stay newest first.
- **The inbox** opens on who waits (`waiting`), longest wait first; the other views are the person's own, no owner, everyone and closed.
- **A locked tab opens a page** that shows what's inside and who to ask (App-WeddingLocked). It is never just greyed out, and its name stays readable.
- **Asking for changes asks what.** One tap opens "What should change?", and the answer goes to the team as the client's comment on that version.
- **A slow start says so.** After 600 ms with no answer the app shows its name and "Opening AMPM…", never an empty page.

### Words

- Sentence case everywhere. Short, plain and in the second person: "Four things need your yes".
- Titles say what is true, not what the page is called: "Seven to answer", not "Hotel enquiries queue".
- A button says what will happen: "Send version 1 to Ananya", not "Submit".
- An error names the fix and what was kept.
- An empty box looks empty. Its grey text says what to do, "Choose a date", or that it is an example, "e.g. 300". On the boards the boxes are filled in: "12 Feb 2027" or "300" in an empty one reads as an answer already given. ESLint refuses a hint that is a number, an address or a name without its "e.g.".
- A page someone can't open is not an error: it says "This isn't open to you", or what opens it ("See plans"), and never offers to try again. The menu leaves out what the server would refuse, and an address on the other side of the app goes to the person's own home (D-266).
- To a client it is an "enquiry" and a "saved hotel", never a request or a shortlist.
- Commas, not middots; no arrows typed in the words. A day close by has no year: "Until 9 Jan".
- Copy defaults live in `packages/ui/src/copy.ts`.

### Rules that don't move

- A client screen never shows a cost, a margin or an internal note, and the server never sends one. This design changes nothing in the API or the permission matrix.
- Never colour alone: a word is always there.
- Touch targets are at least 44.
- Large text is never cut. Once the phone's text is at an accessibility size (`useLargeText()`), a row's words run on, a button's label takes a second line, and what stands beside a title or a name goes under it.
- On a page that opens on a picture, a midnight strip stands behind the phone's clock once the page is scrolled, so the time and the battery can be read over a cream card. `Screen` does this. However tall, a pop-up stops below the clock: up there iOS keeps every touch to itself, and its cross could not be pressed. `Sheet` does that.
- The phone's keyboard never covers the box being typed in, nor the button under it, on a page or in a pop-up, on iOS and on Android. `Screen` and `Sheet` do that through one rule, `keyboardAvoidance`. iOS leaves a box of several lines where it is, so `Sheet` and `Screen` scroll to it and along with it as it grows (`useTypedFieldInView`). With a footer the keyboard makes the list shorter. Without one iOS makes the room inside the page, which stays as tall as it was, so the page works out what the keyboard covers: the room is never made twice. The phone itself scrolls to the box alone, so a button that stands on the page, not in a footer, would stay covered: **put a `FormArea` round the form's boxes and its button**, and the page goes on to that button. What shows is the box with its label and all that follows it down to the button; where that is more than the keyboard leaves room for, the box alone. A pop-up without a footer is one such form by itself, so it needs nothing.
- A pop-up has one view with `accessibilityViewIsModal`, round all but its scrim. iOS reads only the innermost one in a window: a second, on the panel alone, hid the toast beside it from VoiceOver. The iPhone simulator shows this and component tests don't.
- In a browser a page has one title (`hero`, `display` or `title`, level 1), its parts are `heading` (level 2) and what is in a part `subheading` (3); `Text` says the level by itself. A part drawn as large as a title takes `aria-level={2}`, and a figure in one of these sizes `accessibilityRole="text"`, or it is announced as a heading.
- Everything works with a keyboard. The first Tab offers the way past the menu; a page that opens has the focus on its title, and Back returns it to where it was. Tabs and choices are one stop of the Tab key, the arrows go through them and Enter or Space chooses: put `{...useArrowKeys("radio")}` on the View round a new group. The days of a `Calendar` have theirs.
- Every text and background pair is 4.5:1 or better. `pnpm tokens:build` fails otherwise, inside every scope, on night and on day. On the light grounds the five strengths of text are 5.1:1 or better, and a card's focus ring and what must be seen are 3:1. Words that are off are `text-primary/70`, 5.5:1 or better on night, day and paper.

## 9. Where a board and this document differ

| On the board | In the code | Why |
|---|---|---|
| Gold edge on a focused field on paper (Guide-Parts) | A midnight ring | Gold on pearl is 1.6:1, too faint to show where the keyboard is |
| "Reply by 13 Nov" in the sangeet colour (Main, Portal-Home) | `text-alert`, or the gold chip | Function colours never carry a deadline |
| "Proposal" with a green tick while it waits for the client (Portal-Start) | The gold chip with a clock, first in My enquiries, and the gold card first on a phone's home | A tick says it is done, and the one thing only they can do was the last thing on the page |
| The token name `surface-raised` (Guide-Parts) | `surface-elevated` | The token exists already under that name |
| Card radii 20, 22, 26, 34 | 16, 24, 28 or 32 | The nearest token |
| Jaipur and Goa cards in their own orange and yellow (App-Demo, Web-Home, Web-Destinations) | Paper cards with the picture on top, or deep peacock for the chosen one | A colour for each place would never end, and yellow is haldi's |
| Avatars and "Quiet for 6 days" in a light peacock, `#5CC2B4` | `bg-highlight` for the avatar, `text-alert` for the words | No token for it, and a quiet lead needs someone |
| Tab labels `#C9CAD8`, locked tabs `#8E93B0` | `text-muted`, `text-primary/70` | The nearest token; at 45 the name was 3.4:1, too faint to read |
| Approvals among the client's tabs (Main, Portal-Home) | Enquiries, until a wedding opens (D-276, built in D-318) | Both locked tabs opened the same page, and the enquiries a client waits on had no tab |
| The bell for the team's Enquiries (Admin-Home) | A clipboard, as in the client's own menu | A bell says notifications, which are somewhere else |
| A red count beside Late (Admin-Tasks) | The gold count, and the late day itself in `text-alert` | Red is for words, never a fill |
| "Add a photo" on a request, and what a change costs and moves (App-NewRequest, Portal-Requests, App-Request, Portal-Request) | Left out until files (5d) and budgets (3) | Nothing can take a client's photo yet, and no figure stands behind the rows |
| Requests in the client's browser menu, and nothing leading to the account (Portal-Home) | The avatar opens it, with the notices counted on it | The account, notices and sign out were under More, whose place Requests takes |
| "Touches" and what a change costs, and new and closed requests in one list (Admin-Requests) | What it is about, under its title; five views with their counts (D-321) | Nothing works out yet what a change touches (budgets, module 3), and finished ones would bury the new |
| Whose tasks and which wedding, in two rows on a phone (Team-Tasks) | One row of chips: Mine, Everyone’s, then each wedding | Two rows, a search and the views left room for a single task |
| The folded rail as icons alone | Each icon with its name | Nine icons without names have to be learned |
| "Hotel discovery is yours already" on the locked Wedding tab (App-WeddingLocked) | "Finding the hotel comes first" | Someone without a plan, or in a demo, reads this page too |
| Names, hotels, prices, dates, counts | From the API | All sample data. The quote slot on Web-Home is a marked gap for a real family's words |
| "It's free", "Kabir will be told", "Search anything", a note to the team inside a chat, files in chat, and other details the API has no field for | Left out, listed in the pull request | A screen shows only what is true |
| Privacy and terms wording | AMPM's own text | The boards show layout only |
| A chat reply promised within 30 minutes, an enquiry within 24 hours, a deposit due in 7 days and refundable for 21, 12-hour shifts | Whatever AMPM confirms, from configuration | Assumed, to draw the screens |

## 10. Layout and building a screen

| Window | The team | A client in a browser | Which hook |
|---|---|---|---|
| Under 768 | Docked `TabBar`, one column | Docked `TabBar`, one column | |
| 768 to 1023 | `NavRail` folded to icons with their names | Top navigation, columns where two fit | `isWide` |
| 1024 to 1199 | `NavRail` folded, the desktop boards | The desktop boards | `isDesktop` |
| 1200 and up | `NavRail` open, 268 | The desktop boards, 1440 at most | `isRailExpanded` |

- Every screen is a `Screen` with a `ScreenHeader`. `width="wide"` is a page, `"split"` a page in columns, `"content"` (768) one form or one reading column. The screen takes its side gaps from the navigation around it.
- Panels stand side by side through `Columns`, `Grid`, `SplitPane` and `MasterDetail`, never a screen's own `lg:flex-row`. `Grid` takes `xl` columns too, for what fits side by side only from 1280.
- The rail and the tabs show only the areas the person's role grants. The server still refuses the rest.

Building one:

1. Find its board in [SCREENS.md](../../reference_docs/design/festival-night/SCREENS.md) and read the exact values from the HTML.
2. Compose the parts in section 5. A variant before a component; a token before a value.
3. One gold action. Paper for what is read or decided on, night for the rest.
4. Loading, empty, error and offline, with the shared parts; targets of 44; a visible focus ring.
5. Check it at 390, 768, 1024 and 1440 against the board, with the text at 200%, and on a phone at its largest ordinary and an accessibility text size.
