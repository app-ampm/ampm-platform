import type { ReactNode } from "react";

import {
  chipInk,
  chipStyles,
  chipTextStyles,
  cn,
  type ChipSize,
  type OutlineName,
  type StatusTone,
} from "@ampm/ui/styles";
import { SiteIcon } from "@ampm/web-forms";

export interface ChipProps {
  /** The word that carries the meaning ("Verified", "Indicative"); never colour alone. */
  readonly children: ReactNode;
  /**
   * success (settled), warning (waiting on someone else), danger (needs you, late), neutral (old or
   * closed, default), info (a plain fact), brand (a highlight such as "Featured").
   */
  readonly tone?: StatusTone | undefined;
  readonly size?: ChipSize | undefined;
  /** Replaces the tone's own icon; `null` leaves it out where a row of chips would repeat it. */
  readonly icon?: OutlineName | null | undefined;
  readonly className?: string | undefined;
}

/** The icon a tone takes when the caller names none, as the apps' StatusChip has it. */
const TONE_ICON: Readonly<Record<StatusTone, OutlineName | null>> = {
  success: "check",
  warning: "clock",
  danger: "alert-triangle",
  neutral: "history",
  info: null,
  brand: null,
};

/**
 * The kit's StatusChip on the DOM: a solid pill in Manrope 700 at 13.
 *
 *   <Chip tone="success">Verified 2 Nov</Chip>
 *   <Chip tone="brand">Featured</Chip>
 */
export function Chip({ children, tone = "neutral", size = "md", icon, className }: ChipProps) {
  const glyph = icon === undefined ? TONE_ICON[tone] : icon;
  return (
    <span className={cn(chipStyles({ tone, size }), className)}>
      {glyph ? <SiteIcon name={glyph} className={cn("size-3.5", chipInk[tone])} /> : null}
      <span className={chipTextStyles({ tone })}>{children}</span>
    </span>
  );
}
