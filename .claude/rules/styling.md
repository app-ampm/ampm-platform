---
paths:
  - "packages/ui/**"
  - "packages/tokens/**"
  - "apps/*/src/**/*.tsx"
  - "**/tailwind.config.*"
  - "**/global.css"
---
# Styling rules: Tailwind everywhere

- One system: Tailwind on web, NativeWind on native, identical class names. One Tailwind major across the whole repo, the one NativeWind's stable release supports; check NativeWind's current docs, never mix majors.
- Theme values live only in `packages/tokens`. `pnpm tokens:build` generates `tailwind.preset.cjs` (Expo), `tailwind.preset.web.cjs` (the Next.js site) and `tokens.css` (the CSS variables). Each app's Tailwind config is `presets: [preset]` plus `content` globs and nothing else. Zero theme values in app configs or global.css.
- Colours are semantic, never raw: `bg-surface`, `bg-surface-elevated`, `text-primary`, `text-body`, `text-muted`, `border-subtle`, `bg-brand`, `bg-highlight`. They map to CSS variables. Palette names like `bg-blue-500` are forbidden outside `packages/tokens`.
- Dusk (`docs/design/dusk.md`) is the design system, on obsidian everywhere, the team's pages too. No `dark:` classes, no scheme toggle. Cards are solid colours. Nearly every card is a panel (`Card` with no tone). One card on a screen may be ivory (`tone="ivory"`), for the one thing to act on, and its main button turns dark by itself. A coloured card carries its scope beside its fill (`on-paper bg-surface`, `on-gold bg-surface`, undone by `on-night`), and the classes inside stay the same (`text-primary`, `text-muted`, `text-accent`); never write a second set of classes for ivory. Gold (`bg-brand`) is the one main action on a screen; brown (`bg-highlight`) with `border-brand` is what is chosen, and nothing muted stands on it; `text-accent` is for small gold words and links (gold itself can't be read on ivory); `text-alert` is for late and wrong, with the problem icon. There is no red and no green.
- A wedding function has no colour of its own: its name says which it is. Don't use the `function-*` tokens or the `on-mehendi`, `-haldi`, `-sangeet`, `-wedding` scopes in new code; the last step of the rebrand removes them, with `on-day` and the `paper` and `gold` card tones.
- Any tint is a token plus an opacity step from `packages/tokens/src/opacity.ts` (`bg-overlay/70`, `text-primary/45`); any other `/n` silently generates no CSS.
- No blur, glass, rim, glow, or drop shadow: a card is told from the background by its colour, and a panel or an ivory card has no outline. Internal amounts only inside `InternalPanel`, staff screens only.
- Composition: `cn()` from `packages/ui/src/lib/cn.ts` (clsx + tailwind-merge). Variants via `class-variance-authority` in `<name>.styles.ts` next to the component.
- No arbitrary values (`w-[137px]`, `bg-[#333]`). No `style={{}}` except truly dynamic numbers (measured widths, animation values). No hex, rgb or px literals anywhere else.
- Every Tailwind `content` glob includes `../../packages/ui/src/**/*.{ts,tsx}`. Shared packages ship source, not compiled CSS.
- Spacing on the 4px scale (`p-2`, `gap-4`), type via the `text-*` scale from tokens, radius via `rounded-*` tokens. Flex layout; absolute positioning needs a comment saying why.
- Responsive: mobile-first `md:` and `lg:` on web; on native use layout components and `useBreakpoint()` from `packages/ui`, with tablet layouts for both apps.
- A plain `View` whose round shape gets its colour only in some states (a tab's pill) takes `collapsable={false}`: Android makes the view when the colour comes and then forgets the round, so it shows a square. A state that is always coloured, and a `Pressable`, need nothing.
- Platform differences go in `.web.tsx` and `.native.tsx` files or NativeWind's `web:` and `native:` variants, never `Platform.OS` checks inside class strings.
- Fonts declared in tokens, loaded with `expo-font` (native), `next/font` (website) and `apps/mobile/src/lib/app-fonts.css` (the portal, D-349), used only via `font-*` classes: Cormorant Garamond (`font-display` 500 for headlines and names, `font-display-semibold` 600 for large figures, 22px and up, always with `lining-nums`, which `Text` adds), Manrope (`font-sans*`: everything read or pressed, data with `tabular-nums`), Tiro Devanagari Hindi (`font-devanagari`: Hindi headlines and greetings). Nothing is smaller than 13px except tab labels, count badges and a small button's label at 12. Capitals are for a button's label only, through its recipe; the words in the code stay in sentence case. Motion durations and easings from tokens; Reanimated native, CSS transitions web; reduced motion respected.
- The Next.js site uses `@ampm/tokens/tailwind.preset.web` (next/font variables, the `web:` variant) and reuses the library's class recipes from `@ampm/ui/styles`; it never imports React Native.
