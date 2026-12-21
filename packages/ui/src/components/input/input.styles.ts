import { variants, type VariantProps } from "../../lib/variants";
import { textStyles } from "../text/text.styles";

/**
 * A field's frame (docs/design/festival-night.md §5): a solid fill with a 1.5 edge that shows on paper,
 * radius 16, 50 tall (56 for `lg`: guest pages, sign-in). Focus turns the edge the focus colour and adds
 * the ring: tracked in React on native (`state: "focused"`) and by `focus-within` on the web, so the
 * website's plain inputs get it from CSS alone. An error turns the edge the alert colour; disabled is
 * dashed with no fill.
 *
 * `search` is the box over a list: a pill in the track's colour with no edge (a night card on night).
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
      look: { field: "rounded bg-field", search: "rounded-full bg-track px-4.5" },
      state: {
        default: "border-field-edge",
        focused: "border-focus web:shadow-halo",
        error: "border-alert",
        // A read-only field can still take focus on the web; it keeps its dashed edge.
        disabled:
          "border-dashed border-field-edge bg-transparent web:focus-within:border-field-edge web:focus-within:shadow-none",
      },
      size: { md: "min-h-12.5", lg: "min-h-14" },
      multiline: { false: "", true: "items-start" },
    },
    compoundVariants: [{ look: "search", state: "default", className: "border-transparent" }],
    defaultVariants: { look: "field", state: "default", size: "md", multiline: false },
  },
);

/** The text inside the frame: Manrope 600 at 16, the placeholder muted, the cursor the accent. */
export const fieldTextStyles = variants(
  [
    "flex-1 bg-transparent py-3 font-sans-semibold text-base text-primary web:font-semibold",
    "native:selection:text-accent caret-accent placeholder:text-muted web:outline-none",
  ],
  {
    variants: {
      disabled: { true: "text-muted", false: "" },
      multiline: { true: "min-h-24 align-top font-sans-medium web:font-medium", false: "" },
    },
    defaultVariants: { disabled: false, multiline: false },
  },
);

/** Holds a prefix and its divider; stretches to the frame so the divider spans one line of text. */
export const fieldAffixStyles = "flex flex-row items-center gap-3 self-stretch py-3";

/** "+91" before a mobile number: Manrope 700, muted. */
export const fieldPrefixTextStyles = "font-sans-bold text-base text-muted web:font-bold";

/** The rule between a prefix and the value. */
export const fieldDividerStyles = "w-px self-stretch bg-field-edge";

/** The label above a field: Manrope 700 at 15. */
export const fieldLabelStyles = `${textStyles({ variant: "label", tone: "primary" })} text-md`;

/** The help line below a field. */
export const fieldHelpStyles = textStyles({ variant: "bodySmall", tone: "muted" });

/** The error line below a field, naming the fix ("Enter a 10-digit number"); an icon stands before it. */
export const fieldErrorStyles = textStyles({ variant: "label", tone: "alert" });

export type FieldStyleProps = VariantProps<typeof fieldStyles>;
export type FieldState = NonNullable<FieldStyleProps["state"]>;
export type FieldLook = NonNullable<FieldStyleProps["look"]>;
export type InputSize = NonNullable<FieldStyleProps["size"]>;
