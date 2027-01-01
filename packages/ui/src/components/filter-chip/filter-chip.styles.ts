import { variants, type VariantProps } from "../../lib/variants";
import { focusRingStyles, groupFocusRingStyles } from "../../lib/surface-styles";

/**
 * The choice pills over a list (docs/design/dusk.md §4). Two kinds:
 *
 *   view     pick one of several ways to look at the list ("All 24", "Needs you 3")
 *   filter   switch several on at once ("Lake view", "Palace"): each one that is on shows a tick
 *
 * Off is a line; on is brown with a gold line, and obsidian on an ivory card. A view is 44 tall on a phone and 48 at a
 * desk; a filter is 36 on a phone, inside its 44 target, and 44 at a desk. Disabled is the shared quiet look. It changes
 * at once: in a fade, one that has just come on ivory has ivory words on ivory.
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
    "rounded-full border-1.5 border-strong",
  ],
  {
    variants: {
      kind: {
        view: "min-h-touch gap-2 px-4 py-2 md:min-h-12 md:px-5",
        filter: "min-h-9 px-3 py-1 md:min-h-touch md:px-4.5",
      },
      selected: { true: "border-brand bg-highlight", false: "bg-transparent" },
      disabled: { true: "border-subtle bg-transparent", false: "" },
      nested: { true: groupFocusRingStyles, false: focusRingStyles },
    },
    compoundVariants: [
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
export const filterChipLabelStyles = variants("font-sans-semibold web:font-semibold", {
  variants: {
    kind: {
      view: "text-sm lg:text-sm",
      filter: "text-sm lg:text-sm",
    },
    selected: { true: "", false: "text-primary" },
    disabled: { true: "text-muted", false: "" },
  },
  compoundVariants: [{ selected: true, disabled: false, className: "text-highlight-ink" }],
  defaultVariants: { kind: "view", selected: false, disabled: false },
});

/** The count inside a chip: quieter than its label. */
export const filterChipCountStyles = variants("font-sans-semibold tabular-nums web:font-semibold", {
  variants: {
    kind: {
      view: "text-sm lg:text-sm",
      filter: "text-sm lg:text-sm",
    },
    selected: { true: "", false: "text-muted" },
  },
  compoundVariants: [{ selected: true, className: "text-highlight-ink" }],
  defaultVariants: { kind: "view", selected: false },
});
