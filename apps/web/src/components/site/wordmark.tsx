import Link from "next/link";

import { cn, linkStyles, textStyles } from "@ampm/ui/styles";

import { SITE_COPY } from "./site-copy";

export interface WordmarkProps {
  /** Runs before navigating (the phone menu closes itself). */
  readonly onNavigate?: (() => void) | undefined;
  /** Its size, where it is not the bar's. */
  readonly className?: string | undefined;
}

/** "AMPM" in Cormorant Garamond, linking home: 30 on a phone, 36 at a desk. */
export function Wordmark({ onNavigate, className }: WordmarkProps) {
  return (
    <Link
      href="/"
      aria-label={SITE_COPY.home}
      onClick={onNavigate}
      className={cn(
        linkStyles({ variant: "nav" }),
        textStyles({ variant: "wordmark" }),
        "self-center text-3xl tracking-wordmark lg:text-4xl",
        className,
      )}
    >
      {SITE_COPY.wordmark}
    </Link>
  );
}
