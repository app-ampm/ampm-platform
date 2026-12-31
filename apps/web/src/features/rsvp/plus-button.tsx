import type { ComponentPropsWithoutRef } from "react";
import { cn, focusRingStyles, textStyles } from "@ampm/ui/styles";
import { SiteIcon, type SiteIconName } from "@ampm/web-forms";

export interface PlusButtonProps extends Omit<
  ComponentPropsWithoutRef<"button">,
  "type" | "className" | "children"
> {
  readonly children: string;
  /** A tick once something is there. */
  readonly icon?: Extract<SiteIconName, "plus" | "check"> | undefined;
}

/**
 * A quiet way to add something, as words behind a gold plus (ARsvp2, ARsvpMeals): "Add somebody".
 *
 *   <PlusButton onClick={open}>{bring.open}</PlusButton>
 */
export function PlusButton({ children, icon = "plus", ...button }: PlusButtonProps) {
  return (
    <button
      type="button"
      className={cn(
        "group flex min-h-touch min-w-0 max-w-full items-center gap-2.5 self-start rounded-sm text-left",
        focusRingStyles,
      )}
      {...button}
    >
      <SiteIcon name={icon} className="size-4.5 text-accent" />
      <span
        className={cn(
          textStyles({ variant: "label" }),
          "min-w-0 transition-colors duration-base group-hover:text-accent motion-reduce:transition-none",
          // What a guest wrote may be long, and is a line here; the words that ask are never cut.
          icon === "check" ? "truncate" : "text-pretty",
        )}
      >
        {children}
      </span>
    </button>
  );
}
