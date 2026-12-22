import { variants, type VariantProps } from "../../lib/variants";
import type { FunctionColour } from "../function-mark/function-mark.styles";
import { focusRingStyles, groupFocusRingStyles } from "../../lib/surface-styles";

/**
 * The choice pills over a list (docs/design/festival-night.md §5). Two kinds:
 *
 *   view     pick one of several ways to look at the list ("All 24", "Needs you 3"): the one that is on
 *            turns pearl with midnight text (midnight with pearl text on paper)
 *   filter   switch several on at once ("Lake view", "Palace"): each one that is on turns peacock and
 *            shows a tick
 *
 * Off is a night card with pearl text (pearl shade on paper). A view is 44 tall on a phone and 48 at a
 * desk; a filter is 36 on a phone, inside its 44 target, and 44 at a desk. Disabled is the shared dashed
 * look.
 *
 * The website's chip is one element, a toggle button with its own hover, press and focus:
 *
 *   <button aria-pressed={on} className={filterChipStyles({ selected: on })}>
 *     <span className={filterChipLabelStyles({ selected: on })}>Lake view</span>
 *   </button>
 *
 * In the app the pill sits inside its target (`filterChipTargetStyles`), which takes focus, hover and
 * press for it (`nested`).
 */
export const filterChipStyles = variants(
  [
    "flex min-w-touch flex-row items-center justify-center gap-1.5 self-start",
    "rounded-full border-1.5 border-transparent",
    "web:transition-colors web:duration-base web:motion-reduce:transition-none",
  ],
  {
    variants: {
      kind: {
        view: "min-h-touch gap-2 px-4 py-2 md:min-h-12 md:px-5",
        filter: "min-h-9 px-3 py-1 md:min-h-touch md:px-4.5",
      },
      selected: { true: "", false: "bg-track" },
      disabled: { true: "border-2 border-dashed border-field-edge bg-transparent", false: "" },
      nested: { true: groupFocusRingStyles, false: focusRingStyles },
    },
    compoundVariants: [
      { kind: "view", selected: true, disabled: false, className: "bg-primary" },
      { kind: "filter", selected: true, disabled: false, className: "bg-highlight" },
      {
        selected: false,
        disabled: false,
        nested: false,
        className: "active:bg-surface-inset web:hover:bg-surface-inset",
      },
      {
        selected: false,
        disabled: false,
        nested: true,
        className: "group-active:bg-surface-inset web:group-hover:bg-surface-inset",
      },
    ],
    defaultVariants: { kind: "view", selected: false, disabled: false, nested: false },
  },
);

export type FilterChipStyleProps = VariantProps<typeof filterChipStyles>;
export type FilterChipKind = NonNullable<FilterChipStyleProps["kind"]>;

/**
 * The pressable around a chip's pill in the app: 4 above and below make a 36 filter a 44 target, and the
 * negative margins keep the row as tall as the pill. It takes keyboard focus as the `group`.
 */
export const filterChipTargetStyles = variants("group flex self-start web:outline-none", {
  variants: {
    kind: { view: "", filter: "-my-1 py-1" },
    disabled: { true: "web:cursor-not-allowed", false: "web:cursor-pointer" },
  },
  defaultVariants: { kind: "view", disabled: false },
});

/** The label: Manrope 700 in the ink of the fill it sits on; muted when disabled. */
export const filterChipLabelStyles = variants("font-sans-bold web:font-bold", {
  variants: {
    kind: {
      view: "text-md md:text-base lg:text-base",
      filter: "text-sm md:text-base lg:text-base",
    },
    selected: { true: "", false: "text-primary" },
    disabled: { true: "text-muted", false: "" },
  },
  compoundVariants: [
    { kind: "view", selected: true, disabled: false, className: "text-surface" },
    { kind: "filter", selected: true, disabled: false, className: "text-highlight-ink" },
  ],
  defaultVariants: { kind: "view", selected: false, disabled: false },
});

/** The count inside a chip: quieter than its label. */
export const filterChipCountStyles = variants("font-sans-semibold tabular-nums web:font-semibold", {
  variants: {
    kind: {
      view: "text-md md:text-base lg:text-base",
      filter: "text-sm md:text-base lg:text-base",
    },
    selected: { true: "", false: "text-muted" },
  },
  compoundVariants: [
    { kind: "view", selected: true, className: "text-surface/75" },
    { kind: "filter", selected: true, className: "text-highlight-ink" },
  ],
  defaultVariants: { kind: "view", selected: false },
});

/**
 * A chip that stands for a wedding function ("Sangeet"): that function's own colour while it is on. Off, a
 * filter is an outline, and a view stays the night pill with the function's mark in it. Merge it over
 * `filterChipStyles`.
 */
export const functionChipStyles = variants("min-h-touch px-4 md:min-h-12.5 md:px-5", {
  variants: {
    kind: { view: "", filter: "" },
    of: { mehendi: "", haldi: "", sangeet: "", wedding: "", other: "" },
    selected: { true: "", false: "" },
  },
  compoundVariants: [
    { kind: "filter", selected: false, className: "border-field-line bg-transparent" },
    { of: "mehendi", selected: true, className: "bg-function-mehendi" },
    { of: "haldi", selected: true, className: "bg-function-haldi" },
    { of: "sangeet", selected: true, className: "bg-function-sangeet" },
    { of: "wedding", selected: true, className: "bg-function-wedding" },
    { of: "other", selected: true, className: "bg-highlight-deep" },
  ],
});

/** The ink on a function's colour, for its label and its tick. */
export const functionChipInk = {
  mehendi: "text-function-mehendi-ink",
  haldi: "text-function-haldi-ink",
  sangeet: "text-function-sangeet-ink",
  wedding: "text-function-wedding-ink",
  other: "text-highlight-deep-ink",
} as const satisfies Record<FunctionColour, string>;
