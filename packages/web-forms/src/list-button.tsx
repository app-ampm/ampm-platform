import { buttonLabelStyles, buttonStyles, cn, focusRingStyles, textStyles } from "@ampm/ui/styles";

import { SiteIcon } from "./site-icon";

/**
 * How a list's press looks: `add` is the wide dashed pill where the next row will stand, `add-inset` the
 * outlined pill of a list inside a row, `remove` the outline in the alert colour.
 */
export type ListButtonLook = "add" | "add-inset" | "remove";

export interface ListButtonProps {
  readonly look: ListButtonLook;
  readonly text: string;
  readonly id?: string | undefined;
  /** Its name for screen readers when the words alone are not enough ("Remove Deluxe"). */
  readonly label?: string | undefined;
  readonly onPress: () => void;
}

const DASHED = cn(
  focusRingStyles,
  "flex min-h-14.5 w-full flex-row items-center justify-center gap-2 rounded-full border-1.5 border-dashed border-strong px-5 py-2",
  "web:transition-colors web:duration-base web:hover:bg-primary/8 web:motion-reduce:transition-none",
);

/** The button's own classes, and its words', by look. */
const LOOKS: Readonly<Record<ListButtonLook, { readonly pill: string; readonly text: string }>> = {
  add: { pill: DASHED, text: cn(textStyles({ variant: "label", tone: "primary" }), "text-lg") },
  "add-inset": {
    pill: buttonStyles({ variant: "secondary", size: "sm" }),
    text: buttonLabelStyles({ variant: "secondary", size: "sm" }),
  },
  remove: {
    pill: buttonStyles({ variant: "destructive", size: "sm" }),
    text: buttonLabelStyles({ variant: "destructive", size: "sm" }),
  },
};

/**
 * Add and Remove on a list of repeatable rows (RepeatableFieldsets).
 *
 *   <ListButton look="add" text="Add another venue" onPress={add} />
 *   <ListButton look="remove" text="Remove" label="Remove Mango Lawn" onPress={remove} />
 */
export function ListButton({ look, text, id, label, onPress }: ListButtonProps) {
  const styles = LOOKS[look];
  return (
    <button id={id} type="button" aria-label={label} onClick={onPress} className={styles.pill}>
      {look === "remove" ? null : <SiteIcon name="plus" className={styles.text} />}
      <span className={styles.text}>{text}</span>
    </button>
  );
}
