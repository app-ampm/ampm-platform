/*
 * @ampm/ui: universal components and UI-only hooks on React Native primitives, react-native-web
 * and NativeWind, styled with @ampm/tokens classes only (.claude/rules/ui.md). The components are the
 * Dusk kit (docs/design/dusk.md §4); the website takes the same class recipes,
 * without React Native, from `@ampm/ui/styles`.
 */

export { cn } from "./lib/cn";
export type { ClassValue } from "./lib/cn";
export { variants } from "./lib/variants";
export {
  flatTintStyles,
  focusRingStyles,
  groupFocusRingStyles,
  internalPanelStyles,
  pressableRowStyles,
} from "./lib/surface-styles";
export { isHiddenFromVoiceOver } from "./lib/accessibility-hidden";
export type { VoiceOverHiding } from "./lib/accessibility-hidden";
export type { VariantProps } from "./lib/variants";
export { AnimatedView } from "./lib/animated-view";
export { CAN_PICK_FILES, pickFile } from "./lib/pick-file";
export type { PickedFile } from "./lib/pick-file";
export { copyText } from "./lib/copy-text";
export { functionLook } from "./lib/function-look";
export type { FunctionLook } from "./lib/function-look";
export { PHOTO_FRAMES, PHOTO_NAMES, placePhoto } from "./lib/photos";
export type { PhotoFrame, PhotoName } from "./lib/photos";
export type { PhotoFadeName } from "./lib/photo-fades";
export { shareText } from "./lib/share-text";

export { ThemeProvider, useTheme } from "./theme/theme-provider";
export type { ThemeProviderProps } from "./theme/theme-provider";
export type { ThemePreference, ResolvedTheme, ThemeContextValue } from "./theme/theme.types";

export { GroundProvider, PageGround, groundScope, useGround } from "./theme/ground";
export type { GroundProviderProps } from "./theme/ground";
export type { Ground } from "./theme/ground.types";
export { useArrowKeys } from "./hooks/use-arrow-keys";
export { isPhoneWindow } from "./hooks/is-phone";
export { useBreakpoint, breakpointFor } from "./hooks/use-breakpoint";
export type { Breakpoint, BreakpointInfo } from "./hooks/use-breakpoint";
export { useReducedMotion } from "./hooks/use-reduced-motion";
export { useLargeText } from "./hooks/use-large-text";
export { useIsClient } from "./hooks/use-is-client";
export { announcementText, politeLiveRegion, useAnnounce } from "./hooks/use-announce";
export { SEARCH_DEBOUNCE_MS, useDebouncedValue } from "./hooks/use-debounced-value";
export { useDelayed } from "./hooks/use-delayed";
export { useUnsavedField } from "./hooks/use-unsaved-field";
export { uiCopy } from "./copy";

// Foundations: type, inner rows and the focus ring, icons, layout.
export * from "./components/booking-steps";
export * from "./components/date-fit";
export * from "./components/price-bar";
export * from "./components/text";
export * from "./components/icon";
export * from "./components/layout";

// Actions and selection.
export * from "./components/button";
export * from "./components/link";
export * from "./components/filter-chip";
export * from "./components/segmented-control";
export * from "./components/choice-row";
export * from "./components/choice-tiles";

// Forms.
export * from "./components/input";
export * from "./components/phone-input";
export * from "./components/otp-input";
export * from "./components/toggle";
export * from "./components/checkbox";
export * from "./components/select";
export * from "./components/calendar";
export * from "./components/date-input";
export * from "./components/time-input";
export * from "./components/date-range-field";

// Status and progress.
export * from "./components/status-chip";
export * from "./components/chat";
export * from "./components/badge";
export * from "./components/progress-bar";
export * from "./components/rating";
export * from "./components/stepper";

// Surfaces and content.
export * from "./components/card";
export * from "./components/list-item";
export * from "./components/section";
export * from "./components/data-table";
export * from "./components/load-more";
export * from "./components/long-rows";
export * from "./components/internal-panel";
export * from "./components/stat";
export * from "./components/avatar";
export * from "./components/money-text";
export * from "./components/photo";
export * from "./components/budget-rooms";
export * from "./components/venue-scale";
export * from "./components/fact-list";
export * from "./components/numbered-list";
export * from "./components/check-list";
export * from "./components/food-mark";
export * from "./components/function-bar";
export * from "./components/image";
export * from "./components/pinned-picture";
export * from "./components/picture-viewer";
export * from "./components/value-pill";
export * from "./components/video";

// Feedback: notices, loading, full-area states, overlays.
export * from "./components/callout";
export * from "./components/offline-banner";
export * from "./components/skeleton";
export * from "./components/state-view";
export * from "./components/empty-state";
export * from "./components/error-state";
export * from "./components/offline-state";
export * from "./components/query-error-state";
export * from "./components/section-error";
export * from "./components/scroll-row";
export * from "./components/share-bar";
export * from "./components/sheet";
export * from "./components/drawer";
export * from "./components/confirm-sheet";
export * from "./components/toast";

// Screen scaffold and navigation.
export * from "./components/screen";
export * from "./components/form-area";
export * from "./components/screen-header";
export * from "./components/sign-in-layout";
export * from "./components/wordmark";
export * from "./components/tab-bar";
export * from "./components/nav-rail";
export * from "./components/page-menu";

export { allStories, defineStories } from "./stories";
export type { Story, StoryModule } from "./stories";
export { Gallery } from "./gallery";
export type { GalleryProps } from "./gallery";
