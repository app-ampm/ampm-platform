# Dusk: the AMPM design system

Obsidian, warm ivory and champagne gold. Photographs carry the mood, type carries the structure, and gold is kept for the one thing to press.

**Status:** built from [BUILD-PLAN.md](../../reference_docs/design/dusk/BUILD-PLAN.md), every step but 17 (the contract and the deposit), which waits for AMPM’s answer to open question 1. What each step left off a board, and why, is in [dusk-what-differs.md](../review/dusk-what-differs.md).

**What wins when two sources disagree:** the token files, then this document, then the boards. The boards are drawn by hand, so a size can be a pixel out.

**How the product behaves** (movement, menus, pop-ups, who is offered what, the team's Home) is in [behaviour.md](behaviour.md). The design before this one is in [archive/festival-night.md](archive/festival-night.md), for the record only.

## 1. Colour

### The seven brand colours

| Name | Hex | Class | Used for |
|---|---|---|---|
| Obsidian | `#151515` | `bg-surface` | The page. Text on ivory and gold |
| Warm Ivory | `#F5F0E7` | `text-primary`; the fill of the ivory card | Headings and values. As a card, the one thing to act on |
| Champagne Gold | `#B79A68` | `bg-brand` | The one main button of a screen, progress |
| Graphite | `#333333` | `border-subtle` | Dividers, and what is settled (`on-graphite`) |
| Soft Grey | `#AAA69F` | `text-muted` | Labels, dates, helper text |
| Deep Bronze | `#806B4D` | `border-strong` on ivory | Lines that must be seen on ivory |
| Ivory Mist | `#E8E1D5` | `bg-surface-inset` on ivory | Quiet fills on ivory |

### Their steps

| Hex | Class | Used for |
|---|---|---|
| `#1E1D1C` | `bg-surface-elevated` | Panels and cards |
| `#2C2A27` | `bg-surface-inset` | One step in: the open menu row, an empty picture, a disabled button |
| `#4A443A` | `bg-highlight`, `bg-waiting`, `bg-track-active` | What is chosen, what waits on someone else, counts |
| `#D8D2C7` | `text-body` | Paragraphs |
| `#CDB283` | `text-accent`, `text-alert`, `border-focus` | Small gold text, links, problems, the focus ring |
| `#7A7367` | `border-strong`, `border-field-line` | Outline buttons, chips, fields |
| `#6E5B40` | `text-accent` on ivory | Small gold text on ivory |
| `#5C564D` | `text-muted` on ivory | Labels on ivory |
| `#D3C8B4` | `border-subtle` on ivory | Dividers on ivory |
| `#8F8370` | `border-field-line` on ivory | Fields on ivory |

### Measured contrast

| Pair | Ratio | Needs |
|---|---|---|
| Headings on the page | 16.1 | 4.5 |
| Paragraphs on a panel | 11.2 | 4.5 |
| Labels on the page, a panel, one step in | 7.5, 6.9, 5.9 | 4.5 |
| Small gold text on a panel, one step in | 8.2, 7.0 | 4.5 |
| A gold button's label | 6.8 | 4.5 |
| Text on ivory: headings, paragraphs, labels, small gold | 16.1, 11.1, 6.4, 5.7 | 4.5 |
| Outline buttons and fields: on the page, a panel, one step in | 3.9, 3.6, 3.0 | 3 |
| Fields on ivory | 3.3 | 3 |

`pnpm tokens:build` measures every pair on every card and refuses to write one that falls short. Two pairs to know by heart: **Champagne Gold on ivory is only 2.4**, so small gold text on ivory is `text-accent`, never `text-brand`; and **Soft Grey on the brown is 4.0**, so nothing muted stands on `bg-highlight`.

### Rules

- **Gold means act.** One gold button on each app screen, or in each website section. Never a gold heading, a gold border for decoration or a gold chip that isn't waiting on the reader.
- **One ivory card.** The eye goes to ivory first. Use it once on a screen, for the thing that needs somebody now. Its button is dark.
- **Chosen is brown with a gold line.** Chips, segments, tiles, the chosen card.
- **Done is ivory with a gold tick. Waiting is gold words.** Never green, never red.
- **There is no red.** A problem is gold, has the problem icon and says what to do. On ivory it is obsidian and bold.
- **A wedding function has no colour.** Its name says which it is, and `functionPhoto(kind)` gives its photograph.
- **The food mark keeps its own two colours** (`food-veg`, `food-non-veg` on `food-ground`). It is the mark Indian law asks for, not decoration.

### Cards and scopes

A coloured card carries its scope beside its fill, and the classes inside stay the same:

```tsx
<View className="on-ivory bg-surface rounded-lg p-6">
  <Text variant="heading">27 hotels need fresh rates</Text>  {/* obsidian, by itself */}
  <Button>Review rates</Button>                              {/* dark, by itself */}
</View>
```

| `Card tone` | Looks like | When |
|---|---|---|
| `night` (default) | A panel | Nearly everything |
| `ivory` | Ivory, dark button | The one thing to act on |
| `figure` | Gold | The one main number of a screen, such as what was received |
| `flat` | One step in | A row or a card inside a panel |
| `internal` | Dashed gold line, a lock | What only the team sees |

The team's pages are dark like everybody's. The scopes are `on-ivory`, `on-gold` and `on-graphite`, and `on-night`, which undoes them for a panel or a sheet drawn inside one.

## 2. Type

| Typeface | Class | Used for |
|---|---|---|
| **Cormorant Garamond 500** | `font-display` | Headings, names of people and places |
| **Cormorant Garamond 600** | `font-display-semibold` | Large figures |
| **Manrope** | `font-sans-*` | Everything read or pressed |
| **Tiro Devanagari Hindi** | `font-devanagari` | Hindi headings and greetings. A Hindi word inside a Latin heading takes it by itself |
| **Noto Sans Devanagari** | follows Manrope on the website | Hindi to read, on the guest pages |

**Always with `lining-nums`.** Cormorant's own digits hang below the line, so "12 February" would look uneven. `Text` adds it to every display variant; never write `font-display` by hand.

| Text variant | Phone | Desk | |
|---|---|---|---|
| `hero` | 50 | 76, then 96 from 1280 | Website openings, sign-in, a couple's names |
| `display`, `title` | 42 | 60 | A screen's title |
| `heading` | 30 | 30, or 36 for a page's section | Card titles, sections |
| `stat` | 42 | 42 to 76 | Large figures, weight 600 |
| `quote` | 26 | 26 | A person's own words |
| `subheading` | 16, weight 600 | 16 | Row titles |
| `body` | 16, weight 400 | 16 | Paragraphs |
| `bodySmall` | 14 | 15 | Second lines |
| `label`, `eyebrow` | 14, weight 600 | 14 | Labels, menus |
| `caption` | 13, weight 500 | 14 | Small text |

The scale is 12, 13, 14, 15, 16, 17 in Manrope and 22, 26, 30, 36, 42, 50, 60, 76, 96, 144 in Cormorant Garamond. 144 is for the homepage's one brand line. Nothing a person reads is under 13; tab labels, counts and a small button's capitals are 12.

**A heading in the app keeps its whole letters.** iOS cuts a line of Cormorant at its own height, and the tails of "y" and "g" go with it, so the library gives a heading room of its own around its line (`SetText`). Write headings with `Text` and never set a line height on one.

**The slanted letters are real letters**, in a file of their own: a browser and a phone must never lean the upright ones. They are for "verse" in AMPMverse, the "&" between two names and a family's own notes.

**Capitals only on buttons.** Headings, labels, menus and dates use sentence case. `text-transform` does it, so a screen reader hears the words as written.

## 3. Shape and space

- **Corners:** 2 on a button and a status label, 3 on a field and a picture, 4 on a card and a sheet. Round only where a thing is round: chips, avatars, switches, counts, a button with nothing but an icon.
- **No shadow, no blur, no glow.** Depth is the panel's colour and the photograph.
- **Lines:** 1px. Rows in a list are ruled in `border-subtle`, 48 to 68 tall.
- **Padding:** cards 20 on a phone, 28 to 32 at a desk. Page edges 20 on a phone, 40 in the app, 72 on the website. Website sections 104 above and below, 56 on a phone.
- **Breakpoints:** 768, 1024 and 1280. In a browser they follow its text size (48, 64 and 80 rem; `useBreakpoint` too), so a window of 1440 with text at twice its size is laid out as one of 720.
- **Above 1440** the page stays 1440 wide (`max-w-frame`). Full-width photographs run to the edges.

### How a page in the app is set

- `Screen` gives the edges and the air: the page's parts stand 36 apart at a desk, 44 from 1024 (`width="wide"`), 24 on a phone. `ScreenHeader` holds the one title, the line under it and, over it, the way back in words (`BackLink`).
- **Cards in a row** begin and end on the same lines, however long a name is: the name at the top, what it holds on the rule, the day at the foot.
- **A strip wider than its place** (tabs, chips) fades into the page before its round arrow, so half a word reads as more to come.
- **Two columns** at 1.4 to 1 with 72 between on the client's pages, 48 on the team's: `PageColumns` with what the page is about in `main` (its sections 48 apart) and what there is to do about it in `side` (its panels 24 apart). On a phone they stand one under another; `isSideFirst` puts the answer first there, and `foot` stays last.
- A part of a page is a `Section`, straight on the page: its heading and, at the right, one quiet link. It stands on a `Panel` only when it is not the page's own subject: the plan, the payments, whom to ask. The page's one ivory `Panel` holds what waits for the reader, with a dark button the panel's whole width.
- **A page that is read from top to bottom**, as a hotel's is, is `Screen width="bands"`: each part a `Band` whose colour and rule run to the window's edges while its words keep the column. One `Band` may be ivory, for what is read rather than looked at. The links to its parts (`useScrollToPart`) stand at the head of it.
- **The pages of one wedding** share a head: the title says how many there are ("Four functions", "Seven things need your yes"), the line under it the hotel and the days, then the wedding's pages as `SegmentedControl look="tabs"`, which roll sideways on a phone. The home has the photograph instead, with the couple's names on it.
- Whatever repeats is **rows, not cards**: `RowList` rules them above, between and below. A row says its name in 600, a second line muted, and at its end an arrow, or gold words where it waits for the reader (`WaitingWords`).

## 4. Parts (`packages/ui`)

Open [AGuide2](../../reference_docs/design/dusk/screens/pictures/AGuide2.jpg) beside this table. Step 1 has already restyled every part marked ●.

| Component | In Dusk |
|---|---|
| `Button` ● | 48 tall (`sm` 44, `lg` 56), 22 at the sides, capitals in Manrope 700 at 13 with 0.1em between the letters. `primary` gold, or dark on ivory. `secondary` a line. `ink` an obsidian button on ivory, `ivory` an ivory one on a photograph, `here` brown for a round button that is on. `gold` stays gold on the website's ivory bands. `ghost` and `link` in sentence case. Under the pointer gold turns pale, a line turns gold |
| Disabled button ● | A quiet fill and muted words **that say what would open it** |
| `Input`, `Select`, `DateInput`, `PhoneInput` ● | Obsidian with a line, 50 tall (`lg` 56), radius 3. The label stays above it. Focus: the line turns gold and the ring shows |
| Field error ● | The line turns gold, and under it the problem icon and one line that says how to fix it. What was typed stays |
| `OtpInput` ● | Six boxes 56 tall with a line, the next one gold, over the whole width of the form |
| `SignInLayout` ● | A photograph beside the form from 1024, over it on a tablet and behind the title on a phone. `welcome` puts AMPM's line on it (the page everybody comes in by); without it the photograph is a strip |
| `Link` ● | Ivory, 600 and always underlined: in a sentence at its size, `standalone` at 14 for "See all" and "Edit". Among the words of a sentence in the app use `LinkInText`, which stands on their line on a phone too |
| `Select` look `row`, `bar`, `ChoiceRow` ● | A choice as its label over what is chosen, with no line and no icon, on the ivory search card (Where, Nights, Guests) |
| `FilterChip` ● | 44 tall, round, a line. On: brown, gold line, a tick where several can be on, or its own icon filled (`iconFilled`, a saved hotel's heart) |
| `ScreenHeader` ● | The one title, the line under it, the way back. Its buttons stand beside the title from 768, beside a `hero` only from 1024 |
| `MoneyText` ● | In full, with a range in one line. `inWords` for a headline: "₹65–80 lakh", spoken in full |
| `Checkbox`, `Toggle` ● | Gold when on, with a dark tick or knob. On ivory, dark. `isChoice` keeps each name bold in a list of choices, and a checkbox's `detail` is a second line under its name |
| `Select` look `line` ● | A choice as words over a line, for what a whole page is about: which wedding, over the guests’ pages |
| `SegmentedControl` ● | `pill`: brown for the one that is on. `tabs` and `nav`: words, with a gold line under the open one |
| `StatusChip` ● | A small label, radius 2. `danger` gold: someone must act now. `warning` brown: someone else has it. `success` a line and a gold tick. `info` a faint line. `neutral` grey: old or closed |
| `Avatar` ● | Initials on gold for the reader. `tone="line"`, a gold ring, for people in a list: AMPM's team |
| `Badge` ● | Brown with ivory figures. It counts what waits for the reader, never a total |
| `Card`, `ListItem` ● | Section 1 |
| `NavRail`, `PageList`, `TabBar` ● | On the page's own ground with a line at the edge. The open place: one step in at a desk, gold icon and word on a phone |
| `Sheet`, `ConfirmSheet` ● | A panel for a form, ivory where it asks for a yes. The button repeats the action: "Approve version 3", never "Yes" or "OK". `isWide` for pictures |
| `Toast` ● | Ivory, with Undo where it can be undone |
| `OfflineBanner` ● | A line round it. Says what is safe first |
| `DataTable` ● | No card round it. Header in muted sentence case. Rows 48 to 56. Money right, a dash for nothing. Waiting in gold words, done in ivory with a tick. Where the window is narrow its rows stand as cards, ruled above and between. Give each column a `width` and, where its words can do with less, a `minWidth`: beside menus or a side column the columns narrow together, and where even the least doesn't fit the rows become cards. Nothing is ever cut off at the edge. Its words and its rules begin and end with its place, in line with the title over it: the table reaches past it by itself, for a row's light, so never pull it out with a margin |
| `InternalPanel` | A dashed gold line and a lock: "Only the team sees this". Use the `lock` icon in place of the closed eye |
| `Stepper` ● | Done brown with a tick, now gold, to come a line. Each step says whose it is. `orientation="rules"` has a rule over each step and no circles, for steps that stand across a page |
| `ProgressBar` ● | Gold on a brown or graphite track |
| `EmptyState`, `ErrorState`, `Skeleton` | [AGuide4](../../reference_docs/design/dusk/screens/pictures/AGuide4.jpg). What happened, what is safe, what to do next. Skeletons only after 300 ms |
| `FactList` ● | Facts beside a muted label 160 wide, ruled like rows. `labelTone="accent"` where the label is a time: "Now", "Then" |

### New parts

| Part | What it is | Board |
|---|---|---|
| `Photo` ● | One of the kit's photographs by its name (`lib/photos.ts`), kept at the part that matters |
| `PhotoPanel` ● | What stands where a hotel, a vendor or a design has no photograph of its own: a panel one step in with its name, or its first letter where it is small |
| `PhotoFade` ● | The fade over a photograph, by where it stands (`lib/photo-fades.ts`); `veil` is dark all over, for words and pictures of the app on it |
| `PhotoHero` ● | A photograph with the fade under the words: 100% obsidian at the foot, 72% a quarter up, 5% above the middle, 86% behind the menu. On a phone the 72% stands at half the height | AGuide3, APortal, Main |
| `Wordmark` ● | "AMPM" upright and "verse" in italics and pale gold. It is the name in the menu and on the sign-in pages; the logo mark, the app's icon and the opening stay as they are | ALogin, AHomeSub |
| `Section` ● | A part of a page: a heading at 30, 36 at a desk, a quiet link at its right, what it holds. `size="lg"` (42, 60 at a desk) on a page read from top to bottom | AHomeSub, AHotel |
| `Band` ● | One part of a page that runs to the window's edges, on `Screen width="bands"` | AHotel |
| `NumberedList` ● | Steps that are not anybody's yet, with a gold numeral at 30. `look="plain"` has no lines between them, for the few that stand under a form | AStart, AAsk |
| `CheckList` ● | What is in something (a gold tick) or not (a lock) | APlans, ADemo |
| `VenuePlan` | The hotel's plan as line work. Not built: AMPM keeps no plan of a hotel, so the home lists the functions under their days instead (`own-weddings/function-days.tsx`) | AGuide3, APortal |
| `VenueScale`, `VenueScaleKey` ● | Every venue of a hotel at one scale, from its length and width: solid walls indoors, a dashed line in the open air. One circle is a table of ten, gold for the guests who are coming. A venue without its measures has its words alone | AHotel |
| `BudgetRooms`, `BudgetRoomsKey` ● | The budget as rooms. Area is the planned amount, hatching is approved, gold is paid. The table always stands under it. It takes plain numbers, the largest first; without `paid` (the client’s page does not know it room by room) there is no gold and the key leaves it out. Hidden from a screen reader, and a small room drops its words: the table says it all | ABudget, AFinance |
| `BookingSteps` ● | Steps with a day and whose each one is | ABooking |
| `PriceBar` ● | A price and its parts, in the same order as the lines | AProposal |
| `DateFit` ● | The nights asked for (solid) and the ones that would also work (dashed) | AEnquiries |

### The app's own (`apps/mobile/src/components`)

| Part | What it is |
|---|---|
| `PageColumns` ● | The two columns of a page, and their order on a phone. `at="xl"` where they only fit from 1280 |
| `Panel` ● | A part on a panel with its own heading; `ivory` for the one thing to act on |
| `TeamListHeader`, `ListTools` ● | The top of a list's page: its title, a line about it, the one gold button; then the search and what narrows the list |
| `PageFigures` ● | A few figures in one line on the page, each with what it is and a note |
| `OpenRow`, `useOpenPart` ● | A row whose open one stands beside the list, marked by a gold bar; on a narrow page a press goes to what it opened |
| `PartGate` ● | A part that is read by itself: its place is kept while it loads, a failure can be tried again, a refusal leaves nothing. `isPlain` without a panel round it |
| `NotePanel` ● | A gold icon, a line and a sentence or two beside what the page is about ("Why isn't it free?") |
| `PhotoTile` ● | A picture with its name straight under it, the whole of it a link: places, saved hotels |
| `RowList`, `FactRows` ● | Ruled rows, and ruled facts that wrap on a phone |
| `BackLink` ● | The way back over a page's title, naming where it goes |
| `WaitingWords` ● | "By 20 January" in gold behind the waiting mark (a circled exclamation mark, on the boards 181 times; never a clock), at the end of a row that waits for the reader |

### The website's own (`apps/web/src/components/site`)

Plain HTML with the kit's own classes (`@ampm/ui/styles`), since the site carries no React Native.

| Part | What it is |
|---|---|
| `PhotoOpening` ● | The top of a page: its picture, its one `h1` and what it is about. 820 tall for the homepage, less for the rest |
| `Band` ● | A part of a page on `night`, `ivory` or `gold`, 104 above and below at a desk and 56 on a phone |
| `SplitBand` ● | Words beside a picture, half the page each; `height` is `tall` (640) or `low` (520) |
| `PhotoBand` ● | Words on a full-width picture, on the dark end of its fade |
| `ClosingBand` ● | The end of a page: one question, the gold button and the free demo |
| `RuledRows`, `RuledColumns` ● | Facts between hairlines, one under another or side by side |
| `GroundPlan` ● | A venue drawn as an architect would. It is never a real hotel's: with `rooms` it says that it is an example |
| `TopicPills` ● | The choices over a list; the chosen one is pressed |
| `VerseMark` ● | AMPMverse's name, read as one word |

Forms on ivory use the underlined fields (`look="line"`, and `LineFields` of `@ampm/web-forms` for the shared ones). The hotel form and the guests’ pages have fields with a line all round, `ProgressSteps look="line"` for how far somebody is, and `FileChooser` for a photograph or a paper.

## 5. Pictures

- Photographs only. Dusk and lantern light, real venues, real people with their permission.
- A heading on a photograph always stands on the dark end of the fade, never on leaves or faces.
- Radius 3, no frame, no arch. A caption says what it is; empty `alt` only when the caption already says it.
- **The photographs are the design's samples, used as they are until AMPM has its own (D-478).** They are in `packages/ui/assets/photos/`; its README says where each one shows. To replace one, save the better photograph under the same name and build again. The files stay out of this public repository, and a checkout without them shows a plain dark ground. **They may go live until then** (the developer, 1 January 2027), and every build for customers carries them: it stops when one is missing, since a plain ground on a live page is a fault nobody would be told of (D-482, `packages/ui/scripts/check-pictures.mjs`).
- **A hotel, a vendor or a design never shows a sample:** it would show somebody else's building or work.

| Where | Smallest size | Framing |
|---|---|---|
| Website hero | 2880 × 1400 | Quiet at the left or in the lower third |
| Full-width band | 2880 × 1100 | The subject in the upper half |
| Half page | 1600 × 1400 | Works as a square too |
| Card | 1200 × 800 | One clear subject |
| Phone hero | 1200 × 1400 | The subject above the middle |

## 6. Icons

One line weight, 1.4 on a 20 grid, in ivory or muted; gold only for the open place in the menu and beside gold words. An icon stands beside a word, except for search, back, menu, save and alerts, which carry a spoken name.

## 7. Movement

Fades of 200 ms and nothing that bounces. The colour of a button, a pill, a tile or a tab changes at once: in a fade, one that has just come on has dark words on a dark ground. `motion.ts` keeps its three durations. With Reduce Motion on, everything jumps to its end.

## 8. Words

- Plain and short. A button says what happens: "Send to the family", "Record payment".
- Sentence case everywhere but on buttons, and buttons are written in sentence case in the code.
- Dates in full where they stand alone: "12 February 2027", "12 to 14 February 2027" (`formatDay`, `formatDayRange`), without the year in a sentence about the weeks around it: "20 January" (`formatNearDay`). Short, "20 Jan", only in a table, a chip or a chat (`formatShortDay`). Money as ₹15,00,000. Times on the 24-hour clock for the team.
- A rate always has the day it was checked beside it.
- Keep the copy that is in the code where a board says the same thing in other words. The boards' names, prices and dates are invented.

## 9. Accessibility

- WCAG 2.1 AA. Text 4.5 to 1, lines and shapes 3 to 1. Words that are off are `text-primary/70`, never fainter.
- 44 by 44 to press, everywhere.
- The focus ring is 2 wide and 2 away: gold on dark, obsidian on ivory.
- One title on each page (`hero`, `display` or `title`, level 1), then `heading` (2) and `subheading` (3). `Text` sets the level. A part drawn as large as a title takes `aria-level={2}`, and a figure in one of these sizes `accessibilityRole="text"`.
- Everything works with the keyboard. A group of tabs or choices is one stop of the Tab key, and the arrows go through it: put `{...useArrowKeys("radio")}` round a new group.
- Colour is never the only sign: a word or an icon says it too.
- Nothing by drag alone. Whatever can be dragged can also be tapped and chosen from a list.
- A drawing of money or rooms has the same facts in a table under it.
- Text at 200% never overlaps and never scrolls sideways. `useLargeText()` is true from 1.36 times the usual size, on a phone and in a browser: buttons then take the lines they need, a strip of tabs scrolls and what stands beside a name goes under it. Sizes from 42 up grow to 1.3 times theirs at most.
