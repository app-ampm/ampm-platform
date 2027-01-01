import { formatPhone, type RsvpContact } from "@ampm/core";
import { cn, focusRingStyles, linkLabelStyles, textStyles } from "@ampm/ui/styles";
import { SiteIcon } from "@ampm/web-forms";

import { useRsvpCopy } from "./rsvp-copy";

const telOf = (phone: string) => `tel:${phone.replaceAll(/[^\d+]/gu, "")}`;

export interface ContactCardProps {
  readonly contact: RsvpContact | null;
  /** It stands under another way on: "Or call the RSVP team". */
  readonly isSecondWay?: boolean | undefined;
}

/**
 * The RSVP team's number as a ruled row to press (ARsvpGone), with the hours somebody answers. Without a number it says
 * whom else to ask.
 *
 *   <ContactCard contact={phase.contact} />
 */
export function ContactCard({ contact, isSecondWay = false }: ContactCardProps) {
  const { help } = useRsvpCopy();
  if (contact === null) return <p className={textStyles({ tone: "body" })}>{help.nobody}</p>;
  return (
    <a
      href={telOf(contact.phone)}
      className={cn(
        "flex min-h-17 w-full items-center gap-4 border-y border-subtle py-2.5 hover:bg-primary/5 active:bg-primary/8",
        focusRingStyles,
      )}
    >
      <SiteIcon name="phone" className="text-accent" />
      <span className="flex min-w-0 flex-1 flex-col">
        <span className={cn(textStyles({ variant: "subheading" }), "text-md")}>
          {isSecondWay ? help.orCall : help.callTeam}
        </span>
        <span className={textStyles({ variant: "bodySmall", tone: "body" })}>
          {[formatPhone(contact.phone), contact.hours].filter((part) => part !== null).join(", ")}
        </span>
      </span>
      <SiteIcon name="arrow-right" className="size-4.5 text-accent" />
    </a>
  );
}

/** "Need help? Call the RSVP team", on one line under what is asked. */
export function HelpLink({ contact }: { readonly contact: RsvpContact | null }) {
  const { help } = useRsvpCopy();
  if (contact === null) return null;
  return (
    <a
      href={telOf(contact.phone)}
      className={cn("flex min-h-touch items-center gap-3 rounded-sm", focusRingStyles)}
    >
      <SiteIcon name="phone" className="size-4.5 text-accent" />
      <span className={cn(linkLabelStyles({ variant: "standalone" }), "no-underline")}>
        {help.call}
      </span>
    </a>
  );
}
