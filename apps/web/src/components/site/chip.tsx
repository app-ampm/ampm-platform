import type { ReactNode } from "react";

import {
  chipIconInk,
  chipStyles,
  chipTextStyles,
  cn,
  type ChipSize,
  type StatusTone,
} from "@ampm/ui/styles";
import { SiteIcon, type SiteIconName } from "@ampm/web-forms";

export interface ChipProps {
  /** The word that carries the meaning ("Verified", "Indicative"); never colour alone. */
  readonly children: ReactNode;
  /**
   * success (settled), warning (waiting on someone else), danger (needs you, late), neutral (old or
   * closed, default), info (a plain fact), brand (a highlight such as "Featured").
   */
  readonly tone?: StatusTone | undefined;
  /** The kit's sizes, and `lg` where the pill is what a row is read for (the hotel form's sections). */
  readonly size?: ChipSize | "lg" | undefined;
  /** Replaces the tone's own icon; `null` leaves it out where a row of chips would repeat it. */
  readonly icon?: SiteIconName | null | undefined;
  readonly className?: string | undefined;
}

/** The icon a tone takes when the caller names none, as the apps' StatusChip has it. */
const TONE_ICON: Readonly<Record<StatusTone, SiteIconName | null>> = {
  success: "check",
  warning: "clock",
  danger: "alert-triangle",
  neutral: "history",
  info: null,
  brand: null,
};

/**
 * The kit's StatusChip on the DOM: a small square label in Manrope 600 at 13.
 *
 *   <Chip tone="success">Verified 2 Nov</Chip>
 *   <Chip tone="brand">Featured</Chip>
 *   <Chip tone="danger" size="lg" icon="pencil">Started</Chip>
 */
export function Chip({ children, tone = "neutral", size = "md", icon, className }: ChipProps) {
  const glyph = icon === undefined ? TONE_ICON[tone] : icon;
  const isLarge = size === "lg";
  const pill = isLarge
    ? cn(chipStyles({ tone }), "min-h-8 shrink-0 px-3.5")
    : chipStyles({ tone, size });
  return (
    <span className={cn(pill, className)}>
      {glyph ? (
        <SiteIcon name={glyph} className={cn(isLarge ? "size-4" : "size-3.5", chipIconInk[tone])} />
      ) : null}
      <span className={cn(chipTextStyles({ tone }), isLarge && "text-md lg:text-md")}>
        {children}
      </span>
    </span>
  );
}
