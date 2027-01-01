import { buttonLabelStyles, buttonStyles } from "@ampm/ui/styles";

import { SiteIcon } from "./site-icon";

/**
 * How a list's press looks: `add` is the outlined button where the next row will stand, `add-inset` a smaller
 * one for a list inside a row, `remove` quiet underlined words: it stands on every row, and none asks to be pressed.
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

/** The button's own classes, and its words', by look. */
const LOOKS: Readonly<Record<ListButtonLook, { readonly pill: string; readonly text: string }>> = {
  add: {
    pill: buttonStyles({ variant: "secondary", size: "md" }),
    text: buttonLabelStyles({ variant: "secondary", size: "md" }),
  },
  "add-inset": {
    pill: buttonStyles({ variant: "secondary", size: "sm" }),
    text: buttonLabelStyles({ variant: "secondary", size: "sm" }),
  },
  remove: {
    pill: buttonStyles({ variant: "link", size: "sm" }),
    text: buttonLabelStyles({ variant: "link", size: "sm" }),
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
