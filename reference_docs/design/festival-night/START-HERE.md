# Festival Night: start here

The new look for AMPM, ready to give to Claude Code: 182 screens, the design rules, a patch for the first step and a prompt for each step after it.

## What to do

1. **Get AMPM's yes** on the [short list of changes](BUILD-PLAN.md#before-you-start-ampm-says-yes) they have to approve. Steps 1 to 3 shouldn't be merged without it.
2. **Update your copy of the code.** Your local `main` was more than 70 commits behind GitHub on 21 December 2026: `git pull` first.
3. **Put this folder in the repository** as `reference_docs/design/festival-night/`, next to `peacock-night`.
4. **Open Claude Code in the project** and paste the prompt below.
5. When a step is merged, start a new session with the next prompt from [BUILD-PLAN.md](BUILD-PLAN.md).

```text
We're replacing the Peacock Night design with Festival Night. The package is in
reference_docs/design/festival-night/. Read START-HERE.md, DESIGN.md and BUILD-PLAN.md,
and look at screens/pictures/Guide-Look.jpg, Guide-Parts.jpg, Portal-Home.jpg,
Admin-Home.jpg and App-Hotel.jpg.
Make a worktree on a branch called feat/festival-night, from the latest origin/main. The
package is only in this checkout, not committed, so move it into the worktree at the same
path and commit it there first. Then do step 1 of BUILD-PLAN.md and nothing else: apply
the patch, update the documents and rules it lists, run `pnpm check`, and show me /home
and /portal at 390 and 1440.
```

## What's in here

| File | What it's for |
|---|---|
| [index.html](index.html) | Open in a browser to look through every screen |
| [DESIGN.md](DESIGN.md) | The rules: colours, type, cards, every component, status, words, behaviour |
| [SCREENS.md](SCREENS.md) | Every screen matched to its route, its file and its step |
| [BUILD-PLAN.md](BUILD-PLAN.md) | Twelve steps, each with a prompt and what "done" means |
| `screens/pictures/` | Each screen as an image |
| `screens/html/` | Each screen as a plain page, for exact sizes, colours and words |
| `art/` | 31 illustrations, as SVG |
| `code/` | The step 1 patch, the arch and garland geometry, a native proof, and six "before" pictures |

## Good to know

- **92 screens can be built now.** Their routes and APIs exist. The other 87 are for modules that aren't built yet (weddings, vendors, approvals, guests, RSVP, the wedding day); the last 3 are the style guide.
- **Everything on the screens is made up**: names, hotels, prices, dates.
- **The HTML is for reading, not copying.** The app is React Native and has its own components.
- The same screens are in your canvas, [AMPM Festival Night](https://claude.ai/artifact/FughEGxq9rfQk14PGt8zsi). If you change something there, this folder doesn't follow.
