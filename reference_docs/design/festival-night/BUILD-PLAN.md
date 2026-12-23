# Build plan

Twelve steps. Each one is a pull request that leaves the app working. The first three restyle the shared parts, so every screen changes at once; the rest rebuild screens to their boards, one area at a time.

Give Claude Code one step at a time, in a new session, with the prompt under the step.

| Step | What | Size | Waits for |
|---|---|---|---|
| 1 | Colours and fonts | Small, patch included | AMPM's yes |
| 2 | Cards, text, buttons, chips, fields | Large | 1 |
| 3 | Navigation, pictures, empty and error states | Medium | 2 |
| 4 | Client: sign-in and finding a hotel | Large | 3 |
| 5 | Client: enquiries, chat, account | Medium | 4 |
| 6 | Team: home, leads, accounts | Medium | 3 |
| 7 | Team: inbox and enquiries | Medium | 6 |
| 8 | Team: hotels | Large | 6 |
| 9 | Team: finance and settings | Medium | 6 |
| 10 | Website | Large | 3 |
| 11 | The form hotels fill in | Small | 10 |
| 12 | Remove what's left of Peacock Night | Small | all |

Merge steps 1 to 3 together. Between them the app is half one look and half the other.

**After step 12:** 87 boards belong to modules with no API yet (weddings, vendors, approvals, guests, RSVP, the wedding day). Each is built when its module is. [SCREENS.md](SCREENS.md) names the module for each.

## Before you start: AMPM says yes

`docs/design/peacock-night.md` says four colours only, dark only, no red. This design changes that, so AMPM decides. Show them [Guide-Look](screens/pictures/Guide-Look.jpg), [Portal-Home](screens/pictures/Portal-Home.jpg) and [Admin-Home](screens/pictures/Admin-Home.jpg).

| AMPM confirms | Blocks step |
|---|---|
| Four wedding colours, used only for functions | 1 |
| Light pearl cards on the night background | 1 |
| Peacock from `#138A85` to `#17968F` (also settles D-077) | 1 |
| Rozha One for headlines; Gilda Display only for the wordmark and quotes | 1 |
| A deep red for late and wrong, in text only | 1 |
| Illustrations until a hotel has cleared photos | 3 |
| The team menu: Inbox and Enquiries at the top, the admin console under Settings | 3 |
| Requests in place of "More" in the client's browser menu | Built in Phase 2, 2d (D-320) |
| The promises on the boards: a chat reply in 30 minutes, an enquiry answer in 24 hours, a deposit in 7 days that comes back for 21, 12-hour shifts | The step that shows them |
| Privacy and terms wording | 10 |

## Rules for every step

1. Read `CLAUDE.md`, `.claude/rules/ui.md`, `.claude/rules/styling.md` and [DESIGN.md](DESIGN.md) first. Run `graphify query` before searching the code.
2. Work in a worktree on its own branch. The checkpoint pushes the main checkout after every turn, so don't build this there.
3. Open the board's picture to see the screen, then its HTML for exact sizes and words. **The HTML is a reference, not code to copy.** Build with `packages/ui`.
4. Change what a screen looks like and how it's arranged. Don't change the API, the permission matrix or what data a client gets.
5. Show only real data. When a board shows something the API doesn't have, leave it out and list it in the PR.
6. Every string on a board is a sample. Names, prices, dates and counts come from the API; interface words can be used as they are.
7. Look at the result at 390, 768 and 1440 beside the board, in the browser, before calling it done.
8. `pnpm check` is green, then `graphify update .`. Update a test when the design changed on purpose; never loosen one to make it pass.
9. End the PR description with the trailer named in the step.

---

## Step 1. Colours and fonts

Apply [code/step-1-colours-and-fonts.patch](code/step-1-colours-and-fonts.patch). It changes twelve files in `packages/tokens`, `packages/ui`, `apps/mobile` and `apps/web`:

- the new palette, the function colours and the tokens for paper, fields, waiting, alert and internal figures;
- the scopes `on-paper`, `on-gold`, `on-peacock`, `on-night` and one for each function, written by `pnpm tokens:build`;
- a contrast gate that checks every pair inside every scope at 4.5:1, with no exceptions left;
- Rozha One as `font-display`, Gilda Display as `font-quote`.

Then do what the patch doesn't:

- Save `DESIGN.md` as `docs/design/festival-night.md`, with its links pointing at `reference_docs/design/festival-night/`. Put a line at the top of `docs/design/peacock-night.md` saying it is replaced by it. Its sections 6 (behaviour), 7 (layout) and 9 (screens) still hold until each screen moves.
- In `CLAUDE.md`, `.claude/rules/styling.md` and `.claude/rules/ui.md`, replace the Peacock Night rules: four colours only, glass, rim and glow, Gilda Display for headlines, Rozha One for greetings only. Point to the new guide.
- Add `reference_docs/design/festival-night/` to `.graphifyignore`, beside the two Peacock Night lines.
- Update `packages/tokens/README.md`.
- Write the decision with `python3 docs/tools/new_decision.py "Festival Night replaces Peacock Night" --area screens`. It relates to D-076 and D-077. Use `--status proposed` until AMPM has said yes.

**Done when:** the app looks the same apart from bolder headlines and a lighter peacock, and nothing overflows. [Before](code/before) shows six screens as they were.

**Trailer:** `Monday: tokens progress Festival Night colours and fonts`

```text
Read reference_docs/design/festival-night/START-HERE.md, DESIGN.md and BUILD-PLAN.md.
Do step 1 only. Apply the patch with `git apply`, run `pnpm tokens:build`, then do the
documents and rules it lists. Finish with `pnpm check`, and show me /home and /portal
at 390 and 1440. Don't start step 2.
```

## Step 2. Cards, text, buttons, chips, fields

Section 5 of DESIGN.md is the list. Work in this order, because each leans on the one before:

1. **Sizes.** In `typography.ts`: `2xs` 12, `xs` 13, `sm` 14, `base` 16, `lg` 17, `xl` 20, `2xl` 24, `3xl` 30, `4xl` 36, `5xl` 44; `6xl` and `7xl` stay. Add the radius `3xl` (`2rem`). These raise every screen a little, so check the dense ones: `/leads`, `/hotels-admin`, `/enquiries`.
2. **`Text`.** The variants, the `accent` and `alert` tones, no uppercase. Move `tone="brand"` to `accent`.
3. **`Icon` and the other JavaScript colours.** Colour through a class, as DESIGN.md section 1 shows: `icon.tsx`, `button.tsx`, `chat-composer.tsx`, `input.tsx`. Do this before any paper card exists, or icons vanish on it.
4. **`Card` and `GlassPanel`.** Solid fills and the new tones. `glass` stays as an alias of `night` until step 12.
5. **`StatusChip`, `Badge`, `Button`, `FilterChip`, `SegmentedControl`, `Toggle`, `Checkbox`.**
6. **`Input`, `Select`, `DateRangeField`, `OtpInput`** and the fields in `packages/web-forms`.
7. **`DataTable`** on a paper card, **`InternalPanel`**, `Callout`, `Sheet`, `Toast`, `Stat`, `ListItem`, `Avatar`, `ProgressBar`, `Stepper`.

Every component keeps its test and its stories, and the stories show it on night **and** on paper. Add a paper section to the Gallery.

**Done when:** `/gallery` matches [Guide-Parts](screens/pictures/Guide-Parts.jpg); no text disappears on any card; `DataTable` screens have a paper table.

**Trailer:** `Monday: ui progress Festival Night shared parts`

```text
Read reference_docs/design/festival-night/DESIGN.md (all of it) and step 2 of BUILD-PLAN.md.
Do step 2, in the order it gives, one commit for each numbered item. Compare /gallery with
screens/pictures/Guide-Parts.jpg as you go. Before you finish, open every staff and client
route at 390 and 1440 and list any place where text, an icon or a field can't be read.
```

## Step 3. Navigation, pictures, empty and error states

- Copy [code/shapes.ts](code/shapes.ts) to `packages/ui/src/lib/shapes.ts` with a test, and export it from `@ampm/ui/styles`.
- New parts: `ArchImage`, `Garland`, `FunctionMark`.
- The pictures in [art/](art/): in the Expo app as bundled assets through the shared `Image`, on the website from `public/`. `PhotoPlaceholder` takes a `scene` and draws one. Map each hotel's destination to a scene in one shared function.
- `TabBar` docked, at most five tabs. `NavRail` 268 wide and solid. The client's top navigation with icons.
- The staff menu in `staff-areas.ts`: the order and names in DESIGN.md section 8. Each area keeps its permission key and its route. The admin console becomes part of Settings.
- `EmptyState`, `ErrorState`, `OfflineState`, `OfflineBanner`, `Skeleton`, from [Admin-States](screens/pictures/Admin-States.jpg).
- `GlowBackdrop` draws nothing.

**Done when:** no striped placeholder is left; eight staff areas fit a phone; a person whose role lacks an area still doesn't see it.

**Trailer:** `Monday: ui progress Festival Night navigation, pictures and states`

```text
Read DESIGN.md sections 4, 5 and 8 and step 3 of BUILD-PLAN.md in
reference_docs/design/festival-night. Do step 3. Keep every permission key and route as
they are; only the order, names and look of the menu change. Test the menu as each
seeded role, on a phone and on a desktop.
```

## Steps 4 to 11. The screens

These all use the same prompt; the step number picks the rows of [SCREENS.md](SCREENS.md). Do one row at a time, phone and desktop together, one commit each.

```text
Read reference_docs/design/festival-night/DESIGN.md and SCREENS.md. Do step N: every row
marked N, plus the rows marked N under "Routes with no board of their own".
For each row: open the pictures, read the HTML for sizes and words, compare with the
screen today, and tell me what the board shows that the API doesn't have. Then rebuild
the screen from packages/ui, with its loading, empty, error and offline states, and
check it beside the board at 390, 768 and 1440. One commit for each row.
```

| Step | Watch for | Done when | Trailer |
|---|---|---|---|
| **4. Client: sign-in, finding a hotel** | The hotel page opens with what it costs and whether your guests fit. A rate always shows the date it was checked. After the month ends, everything saved can still be read | A client can go from sign-in to a saved hotel on a phone without meeting a grey or striped screen | `Monday: client-screens progress Festival Night discovery` |
| **5. Client: enquiries, chat, account** | Asking about a hotel becomes one page. **Accepting a proposal gets a page of its own first**: the deposit, the dates, how to back out, taken from the proposal. The API call doesn't change | One tap can no longer accept a proposal | `Monday: client-screens progress Festival Night enquiries` |
| **6. Team: home, leads, accounts** | Home opens with what's late. Each lead shows its next step and is marked when it goes quiet. No invented figures: leave out "Yours today" and "The next 14 days" until tasks and run-of-show exist | The first thing on `/home` is the longest wait | `Monday: team-screens progress Festival Night home and leads` |
| **7. Team: inbox and enquiries** | Our cost only in dashed boxes. "See what Ananya sees" uses the preview that exists | Someone new can point at what the client will see and what they won't | `Monday: team-screens progress Festival Night inbox and enquiries` |
| **8. Team: hotels** | The largest step: do the list, the hotel and the rates first. The switch that makes a hotel public stays locked, and says why, until its photos are cleared. If the API allows it today, say so and stop: that is a rule for AMPM, not a style | The hotel, its rates and its photos read as one record | `Monday: team-screens progress Festival Night hotels` |
| **9. Team: finance and settings** | Tables on paper. Only the reports that exist | Every settings page is reached from Settings | `Monday: team-screens progress Festival Night settings` |
| **10. Website** | Plain DOM and `@ampm/ui/styles`, never React Native. The price comes from the API. No invented reviews or weddings. Legal words are AMPM's. Run `next build` | The pages match at 390 and 1440, and the contact form still sends | `Monday: website progress Festival Night` |
| **11. Hotel form** | Saving, read-only and conflict behaviour stay exactly as they are. Run the Playwright tests | `pnpm --filter web test:e2e` passes | `Monday: website progress Festival Night hotel form` |

## Step 12. Remove what's left of Peacock Night

- `GlassPanel`, `GlowBackdrop`, `glass.ts`, the rim shadows, the `glass` card tone, the stripes, `expo-blur`.
- Tokens nobody uses any more: `brand-soft`, `highlight-soft`, the `*-soft` status tokens, `nightOnlyPairs`.
- `docs/design/peacock-night.md`: move what still holds into the new guide and archive the rest.
- Check every route with a keyboard, with a screen reader, at 200% text and with Reduce Motion on.

**Done when:** a search for `glass`, `glow`, `stripes` and `Peacock Night` finds only history.

**Trailer:** `Monday: ui progress Peacock Night retired`

```text
Do step 12 of reference_docs/design/festival-night/BUILD-PLAN.md. Prove each thing is
unused before removing it. Then go through every route with the keyboard and at 200%
text, and list what you find.
```

## What has been checked, and what hasn't

The patch in step 1 was built on `a9846c3e` (21 December 2026) and applies to `94448e48`, the newest `main` at the time.

| Checked with the patch applied | Result |
|---|---|
| Lint, class audit and types, everything except the API | Pass |
| Tests: tokens, ui, web, web-forms, mobile, core, policy, api-client | Pass |
| Secret and price scans | Pass |
| The Expo web app, six screens, phone and desktop, with seeded data | No errors, nothing overflows |
| The scopes on NativeWind's native runtime | Pass, in a test |

| Not checked | Why |
|---|---|
| The API's own lint and tests | The patch doesn't touch the API |
| `next build` | It downloads Google fonts, which my workspace can't reach |
| A real iPhone or Android phone | None here |
| Steps 2 to 12 | They are for Claude Code to build |
