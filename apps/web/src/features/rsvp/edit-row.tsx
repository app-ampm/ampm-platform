import Link from "next/link";
import { cn, focusRingStyles, linkLabelStyles } from "@ampm/ui/styles";

import { RowWords, ruleStyles, type RowWordsProps } from "./line-list";
import { useRsvpCopy } from "./rsvp-copy";

export interface EditRowProps extends RowWordsProps {
  readonly href: string;
}

/**
 * A part of the reply on the check before it is sent, and the way back to it (ARsvpReview).
 *
 *   <EditRow href={RSVP_ROUTES.meals} title="What everyone eats" />
 */
export function EditRow({ href, ...words }: EditRowProps) {
  const { check } = useRsvpCopy();
  return (
    <li className={ruleStyles}>
      <Link
        href={href}
        className={cn("flex min-h-15.5 items-center gap-4 rounded-sm py-2.5", focusRingStyles)}
      >
        <RowWords {...words} />
        <span
          className={cn(
            linkLabelStyles({ variant: "standalone", textVariant: "bodySmall" }),
            "shrink-0",
          )}
        >
          {check.edit}
        </span>
      </Link>
    </li>
  );
}
