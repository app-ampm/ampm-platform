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
- Festival Night (`docs/design/festival-night.md`) is the design system, on a night background, and on a light one under the team's own pages once they have the new look (`on-day`, D-352: `PageGround` sets it, so a screen writes nothing for it; a hand-set card of the page's own takes `groundScope[useGround()]`, never `on-night`). No `dark:` classes, no scheme toggle. Cards are solid colours. A coloured card carries its scope beside its fill (`on-paper bg-surface`, `on-gold bg-surface`, `on-peacock`, `on-mehendi`…, undone by `on-night`), and the classes inside stay the same (`text-primary`, `text-muted`, `text-accent`); never write a second set of classes for paper. Gold (`bg-brand`) is the one main action on a screen; peacock (`bg-highlight`) is where you are; deep peacock (`bg-highlight-deep`) is what is settled; `text-accent` is for links and the emphasised word (gold text can't be read on paper); `text-alert` is for late and wrong, in text only.
- The function colours (`bg-function-mehendi`, `-haldi`, `-sangeet`, `-wedding`) mark that wedding function and nothing else, always with its name printed beside them; never a status or an error.
- Any tint is a token plus an opacity step from `packages/tokens/src/opacity.ts` (`bg-overlay/70`, `text-primary/45`); any other `/n` silently generates no CSS.
- No blur, glass, rim, glow, or drop shadow: a card is told from the background by its colour, and a night or paper card has no outline. Internal amounts only inside `InternalPanel`, staff screens only.
- Composition: `cn()` from `packages/ui/src/lib/cn.ts` (clsx + tailwind-merge). Variants via `class-variance-authority` in `<name>.styles.ts` next to the component.
- No arbitrary values (`w-[137px]`, `bg-[#333]`). No `style={{}}` except truly dynamic numbers (measured widths, animation values). No hex, rgb or px literals anywhere else.
- Every Tailwind `content` glob includes `../../packages/ui/src/**/*.{ts,tsx}`. Shared packages ship source, not compiled CSS.
- Spacing on the 4px scale (`p-2`, `gap-4`), type via the `text-*` scale from tokens, radius via `rounded-*` tokens. Flex layout; absolute positioning needs a comment saying why.
- Responsive: mobile-first `md:` and `lg:` on web; on native use layout components and `useBreakpoint()` from `packages/ui`, with tablet layouts for both apps.
- A plain `View` whose round shape gets its colour only in some states (a tab's pill) takes `collapsable={false}`: Android makes the view when the colour comes and then forgets the round, so it shows a square. A state that is always coloured, and a `Pressable`, need nothing.
- Platform differences go in `.web.tsx` and `.native.tsx` files or NativeWind's `web:` and `native:` variants, never `Platform.OS` checks inside class strings.
- Fonts declared in tokens, loaded with `expo-font` (native), `next/font` (website) and `apps/mobile/src/lib/app-fonts.css` (the portal, D-349), used only via `font-*` classes: Rozha One (`font-display`: headlines, names and big numbers, 20px and up, one weight, never bolded; `font-devanagari` is the same face), Manrope (`font-sans*`: everything read or pressed, data with `tabular-nums`), Gilda Display (`font-quote`: the wordmark and quotes only). Nothing is smaller than 13px except tab labels and count badges at 12, and no label is set in capitals. Motion durations and easings from tokens; Reanimated native, CSS transitions web; reduced motion respected.
- The Next.js site uses `@ampm/tokens/tailwind.preset.web` (next/font variables, the `web:` variant) and reuses the library's class recipes from `@ampm/ui/styles`; it never imports React Native.
