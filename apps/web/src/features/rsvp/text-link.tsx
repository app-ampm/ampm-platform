import Link from "next/link";
import { cn, focusRingStyles, linkLabelStyles, textStyles } from "@ampm/ui/styles";

export interface TextLinkProps {
  /** The words before the link, on its line. */
  readonly before: string;
  readonly words: string;
  readonly href: string;
}

/**
 * A quiet way to another page, in a line of its own: "Something changed? Ask for a correction".
 *
 *   <TextLink before="Something changed?" words="Ask for a correction" href={RSVP_ROUTES.ask} />
 */
export function TextLink({ before, words, href }: TextLinkProps) {
  return (
    <p
      className={cn(
        textStyles({ variant: "bodySmall", tone: "muted" }),
        "flex flex-wrap items-center gap-x-1.5",
      )}
    >
      {before}
      <Link
        href={href}
        className={cn(
          linkLabelStyles({ variant: "standalone", textVariant: "bodySmall" }),
          focusRingStyles,
          "inline-flex min-h-touch items-center rounded-sm",
        )}
      >
        {words}
      </Link>
    </p>
  );
}
