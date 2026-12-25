import type { ReactNode } from "react";
import Link from "next/link";
import { cn, focusRingStyles, linkLabelStyles } from "@ampm/ui/styles";

import { useRsvpCopy } from "./rsvp-copy";

export interface EditRowProps {
  readonly href: string;
  /** An icon and the words beside it. */
  readonly children: ReactNode;
}

/**
 * A part of the reply on the check before it is sent, and the way back to it (Rsvp-6-Review).
 *
 *   <EditRow href={RSVP_ROUTES.meals}><SiteIcon name="utensils" /><span>What everyone eats</span></EditRow>
 */
export function EditRow({ href, children }: EditRowProps) {
  const { check } = useRsvpCopy();
  return (
    <li className="border-b border-subtle last:border-b-0">
      <Link
        href={href}
        className={cn("flex min-h-14 items-center gap-3.5 rounded-sm py-2", focusRingStyles)}
      >
        {children}
        <span
          className={cn(
            linkLabelStyles({ variant: "standalone", textVariant: "bodySmall" }),
            "ml-auto shrink-0",
          )}
        >
          {check.edit}
        </span>
      </Link>
    </li>
  );
}
