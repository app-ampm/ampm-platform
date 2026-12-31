---
paths:
  - "packages/ui/**"
  - "packages/tokens/**"
---
# UI library rules

- A component is a folder: `src/components/button/{button.tsx, button.test.tsx, button.stories.tsx, index.ts}`. Platform-specific files (`button.native.tsx`, `button.web.tsx`) only when unavoidable, sharing one `button.types.ts` so props are identical on both platforms.
- Build on React Native primitives (View, Text, Pressable, TextInput) styled with NativeWind token classes only. Arbitrary values (`bg-[#1a1a1a]`, `p-[13px]`) are forbidden; add a token instead.
- Props: a typed `<Name>Props` interface; `variant` and `size` as string unions, never booleans like `isPrimary`; `className` passthrough; `testID`; `...rest` forwarded to the root primitive; `forwardRef` on anything focusable.
- States are mandatory where applicable: default, hover (web), pressed, focus-visible, disabled, loading, error. Loading never changes the component's size.
- Layouts: phone and tablet through `useBreakpoint()` and the layout components, never screen-width conditionals in components. A phone in the app is `base` however it is held (D-475).
- Accessibility: `accessibilityRole` and `accessibilityLabel`; keyboard operable; focus trapped in modals and sheets; errors announced to screen readers. A `Modal` of its own (`Sheet` and `Drawer` have it) ends with `<ToastLayer isOpen={open} />`, or a failed save is drawn behind it, and is shown and closed through `useSheetPage`, or it stays over the page a link opens (D-398).
- No business logic, data fetching, navigation or app imports. If a component needs an app concept (a wedding, a user), it takes it as props.
- Icons only via the shared `Icon`; images only via the shared `Image` (expo-image native, next/image web); links only via the shared `Link` (expo-router native, next/link web). A card, a row, a tab or a button that opens a page takes its `href` beside its `onPress` (a raw `Pressable` spreads `pagePress`): in a browser it is then a real link. The app fills both with `usePageLink()`, or `useAreaNavigation().link` for the menu.
- AMPM's recurring elements are shared components, not per-screen markup: `StatusChip` (text label, never colour alone), `Callout` (indicative, requested, verified, awaiting confirmation; offline; pending sync), `OfflineState`, `OfflineBanner`, `MoneyText` (client-facing amounts only; it never receives an internal amount), `InternalPanel` (staff-only internal figures).
- Screens are built from the Festival Night kit (`docs/design/festival-night.md` §5): `Screen` and `ScreenHeader` for every screen, `Card` for panels (paper to read or decide on, night to pass through, gold for the one thing that needs you, deep peacock for what is settled), `TabBar`/`NavRail` for navigation, never a hand-rolled ScrollView with padding and insets. Match the board named in `reference_docs/design/festival-night/SCREENS.md`.
- A list that loads page after page draws its rows with `LongRows` (the `DataTable` does it already), which draws only those near the window; a scroll view that is not a `Screen` or a `Sheet` gives its content a `ScrollMovesProvider` (D-461).
- A colour that JavaScript reads (`colors[…]`) does not follow a card's scope: give icons, spinners, placeholders and cursors their colour through a class.
- Tokens change only in `packages/tokens/src/*.ts`; run `pnpm tokens:build` to regenerate the Tailwind preset and CSS variables. Never edit generated output.
- Before adding a component, confirm an existing one with a new variant cannot do the job.
- The stories file documents every variant and state; it is the living catalogue of the design system. Shape: `export const stories = defineStories({ title, stories: [{ name, render }] })`, listed in `src/stories/index.ts` and rendered by the `Gallery` on web and native (Storybook, if adopted, wraps these modules).
- User-facing defaults live only in `src/copy.ts` until the apps' i18n replaces them; every component also takes its strings as props.
- Web is server-rendered: nothing that depends on the window or the colour scheme may change the markup before hydration (`useIsClient()`; the theme resolves light until the client takes over).
- A press whose answer is nearly always yes (a heart, a tick, a read mark) shows at once: its hook sends through `atOnce` (`packages/api-client/src/at-once.ts`) and reads again in `onSettled` (D-464). Not for money, for a message or for what AMPM may well refuse.
