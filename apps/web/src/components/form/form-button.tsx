import type { ReactNode } from "react";
import {
  buttonLabelStyles,
  buttonStyles,
  type ButtonSize,
  type ButtonVariant,
} from "@ampm/ui/styles";

export interface FormButtonProps {
  readonly children: ReactNode;
  /** The button's id, for a page that moves focus back to it. */
  readonly id?: string | undefined;
  readonly onClick?: (() => void) | undefined;
  readonly type?: "button" | "submit" | undefined;
  /** primary (gold, one per step), secondary (outline) or ghost. */
  readonly variant?: ButtonVariant | undefined;
  /** The kit's size: lg for the primary, md for the rest, unless a card needs it smaller. */
  readonly size?: ButtonSize | undefined;
  /** As wide as what holds it: the primary always is, another where it stands under one. */
  readonly isWide?: boolean | undefined;
  readonly isDisabled?: boolean | undefined;
  readonly isBusy?: boolean | undefined;
  readonly describedBy?: string | undefined;
  readonly label?: string | undefined;
}

/**
 * A pill button: the kit's Button recipe on a DOM button, the primary as wide as its card. While
 * disabled it is the kit's dashed pill, and it says why in its words.
 *
 *   <FormButton type="submit" isDisabled={!canSend}>Send me a code</FormButton>
 */
export function FormButton({
  children,
  id,
  onClick,
  type = "button",
  variant = "primary",
  size: askedSize,
  isWide = false,
  isDisabled = false,
  isBusy = false,
  describedBy,
  label,
}: FormButtonProps) {
  const isPrimary = variant === "primary";
  const size = askedSize ?? (isPrimary ? "lg" : "md");
  return (
    <button
      id={id}
      type={type}
      onClick={onClick}
      disabled={isDisabled || isBusy}
      aria-busy={isBusy || undefined}
      aria-describedby={describedBy}
      aria-label={label}
      className={buttonStyles({
        variant,
        size,
        fullWidth: isPrimary || isWide,
        disabled: isDisabled,
      })}
    >
      <span className={buttonLabelStyles({ variant, size, disabled: isDisabled })}>{children}</span>
    </button>
  );
}
