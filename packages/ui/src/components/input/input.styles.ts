import { variants, type VariantProps } from "../../lib/variants";
import { textStyles } from "../text/text.styles";

/**
 * A field's frame (docs/design/festival-night.md §5): cream on every ground, with a 1.5 line
 * that shows on paper, radius 16, 50 tall (56 for `lg`: guest pages, sign-in). Focus turns the edge the focus colour and adds
 * the ring: tracked in React on native (`state: "focused"`) and by `focus-within` on the web, so the
 * website's plain inputs get it from CSS alone. An error turns the edge the alert colour; disabled is
 * dashed with no fill.
 *
 * `search` is the box over a list: a pill in the track's colour with no edge (a night card on night), white with the
 * field's line on day.
 * `bar` is a field of a desk's search bar, beside `ChoiceRow`'s: its label inside, over the text.
 * `row` is a line of a phone's card: its label at the left, what is typed at the right.
 * `line` is a field on the website's ivory: only the line under it, in the ink of the words around it.
 *
 *   <div className={fieldStyles({ state: invalid ? "error" : "default" })}>
 *     <span className={fieldAffixStyles}>
 *       <span className={fieldPrefixTextStyles}>+91</span>
 *       <span className={fieldDividerStyles} />
 *     </span>
 *     <input className={fieldTextStyles()} />
 *   </div>
 */
export const fieldStyles = variants(
  [
    "flex flex-row items-center gap-3 border-1.5 px-4",
    "web:focus-within:border-focus web:focus-within:shadow-halo",
  ],
  {
    variants: {
      look: {
        field: "rounded bg-field",
        search: "rounded bg-field",
        bar: "min-h-13 flex-1 rounded-xs bg-transparent px-3.5",
        row: "min-h-12 rounded-sm bg-transparent px-0",
        line: "rounded-none border-0 border-b bg-transparent px-0",
      },
      state: {
        default: "border-field-line",
        focused: "border-focus web:shadow-halo",
        error: "border-alert",
        // A read-only field can still take focus on the web; it keeps its dashed edge.
        disabled:
          "border-dashed border-field-edge bg-transparent web:focus-within:border-field-edge web:focus-within:shadow-none",
      },
      size: { md: "min-h-12.5", lg: "min-h-14" },
      multiline: { false: "", true: "items-start" },
      ground: { night: "", day: "" },
    },
    compoundVariants: [
      { look: ["bar", "row"], state: "default", className: "border-transparent" },
      { look: "search", ground: "day", className: "bg-field" },
      { look: "line", state: "default", className: "border-current" },
      { look: "bar", size: "md", className: "min-h-13" },
      { look: "row", size: "md", className: "min-h-12" },
    ],
    defaultVariants: {
      look: "field",
      state: "default",
      size: "md",
      multiline: false,
      ground: "night",
    },
  },
);

/**
 * The text inside the frame: Manrope 600 at 16 in the ink of its look. It may shrink: a browser's own
 * least width for a text box would push what stands after it out of a narrow field.
 */
export const fieldTextStyles = variants(
  [
    "min-w-0 flex-1 bg-transparent py-3 font-sans-medium text-base web:font-medium",
    "web:outline-none",
  ],
  {
    variants: {
      look: {
        field:
          "native:selection:text-field-muted text-field-ink caret-field-ink placeholder:text-field-muted",
        search: "native:selection:text-accent text-primary caret-accent placeholder:text-muted",
        bar: [
          "native:selection:text-accent text-primary caret-accent placeholder:text-primary",
          "py-0 font-sans-semibold web:font-semibold",
        ],
        row: [
          "native:selection:text-accent text-right text-primary caret-accent placeholder:text-muted",
          "min-w-0 font-sans-extrabold web:font-extrabold",
        ],
        line: "text-lg text-primary caret-accent placeholder:text-muted lg:text-lg",
      },
      disabled: { true: "text-muted placeholder:text-muted", false: "" },
      multiline: { true: "min-h-24 align-top font-sans-medium web:font-medium", false: "" },
    },
    defaultVariants: { look: "field", disabled: false, multiline: false },
  },
);

/** Holds a prefix and its divider; stretches to the frame so the divider spans one line of text. */
export const fieldAffixStyles = "flex flex-row items-center gap-3 self-stretch py-3";

/** "+91" before a mobile number: Manrope 700, muted. */
export const fieldPrefixTextStyles = "font-sans-bold text-base text-field-muted web:font-bold";

/** The rule between a prefix and the value. */
export const fieldDividerStyles = "w-px self-stretch bg-field-muted/30";

/** The label above a field: Manrope 700 at 15. */
export const fieldLabelStyles = `${textStyles({ variant: "label", tone: "primary" })} text-md`;

/** The help line below a field. */
export const fieldHelpStyles = textStyles({ variant: "bodySmall", tone: "muted" });

/** The error line below a field, naming the fix ("Enter a 10-digit number"); an icon stands before it. */
export const fieldErrorStyles = textStyles({ variant: "label", tone: "alert" });

export type FieldStyleProps = VariantProps<typeof fieldStyles>;
export type FieldState = NonNullable<FieldStyleProps["state"]>;
/** The looks the app's Input takes; `line` is the website's alone. */
export type FieldLook = Exclude<NonNullable<FieldStyleProps["look"]>, "line">;
export type InputSize = NonNullable<FieldStyleProps["size"]>;
