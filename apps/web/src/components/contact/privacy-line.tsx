import { cn, linkLabelStyles, linkStyles, textStyles } from "@ampm/ui/styles";

import { PRIVACY_HREF } from "@/components/site/site-links";

export interface PrivacyLineProps {
  /** What the details are used for. */
  readonly text: string;
  readonly linkLabel: string;
  /** Read out after the link's words: "(opens in a new tab)". */
  readonly newTab: string;
}

/**
 * The line under a form's Send: what the details are for, and the privacy notice in a new tab, so
 * reading it never loses what the visitor has typed.
 */
export function PrivacyLine({ text, linkLabel, newTab }: PrivacyLineProps) {
  return (
    <p className={cn(textStyles({ tone: "muted" }), "text-sm lg:text-sm")}>
      {`${text} `}
      <a
        href={PRIVACY_HREF}
        target="_blank"
        rel="noreferrer"
        className={cn(
          linkStyles({ variant: "inline" }),
          linkLabelStyles({ variant: "inline" }),
          "text-sm lg:text-sm",
        )}
      >
        {linkLabel}
        <span className="sr-only">{` ${newTab}`}</span>
      </a>
    </p>
  );
}
