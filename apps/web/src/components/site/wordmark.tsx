import Link from "next/link";

import { cn, linkStyles, textStyles } from "@ampm/ui/styles";

import { SITE_COPY } from "./site-copy";

export interface WordmarkProps {
  /** Runs before navigating (the phone menu closes itself). */
  readonly onNavigate?: (() => void) | undefined;
  /** The footer's is larger: `text-3xl md:text-4xl`. */
  readonly className?: string | undefined;
}

/** "AMPM" in Cormorant Garamond, linking home: 24 on a phone, 30 at a desk. */
export function Wordmark({ onNavigate, className }: WordmarkProps) {
  return (
    <Link
      href="/"
      aria-label={SITE_COPY.home}
      onClick={onNavigate}
      className={cn(
        linkStyles({ variant: "nav" }),
        textStyles({ variant: "wordmark" }),
        "self-center tracking-wordmark lg:text-3xl",
        className,
      )}
    >
      {SITE_COPY.wordmark}
    </Link>
  );
}
