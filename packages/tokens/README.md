# @ampm/tokens

The only place theme values exist (`.claude/rules/styling.md`). The values are **Dusk**
(`docs/design/dusk.md`): obsidian, warm ivory, champagne gold and graphite with their steps, Cormorant
Garamond with Manrope. Plain TypeScript data in `src/`: colours, the surface scopes and
the contrast pairs, opacity steps, spacing, radii, type scale and fonts, shadows, motion, breakpoints,
stacking order, and the logo's own colours.

```bash
pnpm tokens:build
```

writes `dist/` (not committed; `pnpm install` runs it through the root `prepare` script and Turborepo
runs it before any task that needs it):

- `tailwind.preset.cjs` — the Expo app's preset (NativeWind's own preset goes first).
- `tailwind.preset.web.cjs` — the Next.js site's preset: the same theme, every font family pointed at
  its next/font variable (`webFontVariables`), and the `web:` variant so classes shared with
  `packages/ui` mean the same on the site as on Expo's web export.
- `tokens.css` — the CSS variables, for the rare context without Tailwind.

Colours are semantic CSS variables holding RGB channels, so any token takes an opacity step
(`bg-overlay/70`, `text-primary/70`). The steps in `opacity.ts` are the whole tint vocabulary. Dusk
follows no light or dark setting: both schemes hold the same values. Every page stands on obsidian; `on-day`, the
team's light ground before Dusk, holds the same values until the last step of the rebrand takes it out.

A coloured card re-points the variables for everything inside it. `surfaceScopes` in `colors.ts` holds one
set of overrides for each card (`on-paper`, `on-gold`, `on-peacock`, one for each function, and `on-night`
to undo them), and the build writes each as a class that changes nothing by itself. The build fails if a
pair in `contrastPairs` (`contrast-pairs.ts`) is under 4.5:1 on the page or inside any scope.

A part that takes one of these only in some states also carries `scope-ready` (`scopeReady` in `colors.ts`)
in every state. It changes no colour; without it NativeWind makes the view again when the first scope arrives.

```tsx
import { breakpoints, motionMs } from "@ampm/tokens"; // numbers and colours for JavaScript
<View className="on-paper rounded-3xl bg-surface p-7">
  <Text variant="heading" /> {/* obsidian, by itself */}
  <Text className="font-sans-medium text-sm text-muted" />
</View>;
```
