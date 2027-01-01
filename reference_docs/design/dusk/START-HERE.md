# Dusk: start here

Everything Claude Code needs to give AMPM its new look and wire every screen: 322 screens, the design rules, a tested patch for the first step, and a prompt for each step.

## How to use it

1. **Pull the latest code.** The package was made on `main` as it was on 31 December 2026 (`481690fb`).
2. **Put this folder in the project** as `reference_docs/design/dusk/`, next to `festival-night`. Its `.gitignore` keeps `screens/` on your computer: your repository is public, and nobody has checked the right to use the photographs.
3. **Open Claude Code in the project** and paste the prompt below.
4. When a step is merged, open a new session and paste the next prompt from [BUILD-PLAN.md](BUILD-PLAN.md).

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

## What's in here

| File | What it's for |
|---|---|
| [index.html](index.html) | Open in a browser to look through every screen |
| [BUILD-PLAN.md](BUILD-PLAN.md) | Eighteen steps, each with a prompt and what "done" means |
| [DESIGN.md](DESIGN.md) | Colours, type, shapes, every part, words, accessibility |
| [SCREENS.md](SCREENS.md) | Every screen matched to its address, its file and its step |
| [RULES.md](RULES.md) | What is already decided and must not get lost |
| [OPEN-QUESTIONS.md](OPEN-QUESTIONS.md) | Three questions left open, missing facts, photographs |
| [GAPS.md](GAPS.md) | What the boards show that the API doesn't have, and pages without a board |
| `screens/pictures/` | Each screen as an image |
| `screens/html/` | Each screen as a plain page, for exact sizes, colours and words |
| `screens/images/`, `screens/fonts/` | The stand-in photographs and the typefaces the pages use |
| `code/` | The patch for step 1, and pictures of the real app with it applied |

## Good to know

- **Names starting with `A` or `As` are a laptop, `Am` or `Aw` a phone.** `Main` is the website's home on a laptop, `AmHome` on a phone.
- **Nearly every screen can be built now.** Three wait for an answer (step 17), and four website pages wait for real weddings and articles.
- **Everything on the screens is made up**: names, hotels, prices, dates.
- **The photographs are stand-ins.** They must not go live, and not into the public repository.
- **The HTML is for reading, not copying.** The app is React Native and has its own parts.
- The same screens are in the canvas *AMPM Rebrand: Four Design Directions*. If something changes there, this folder doesn't follow.
