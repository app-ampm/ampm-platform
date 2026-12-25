import type { RsvpContact } from "@ampm/core";
import { cn, focusRingStyles, linkLabelStyles, textStyles } from "@ampm/ui/styles";
import { SiteIcon } from "@ampm/web-forms";

import { displayPhone } from "@/components/contact/contact-request";

import { useRsvpCopy } from "./rsvp-copy";

const telOf = (phone: string) => `tel:${phone.replaceAll(/[^\d+]/gu, "")}`;

export interface ContactCardProps {
  readonly contact: RsvpContact | null;
  /** It stands under another way on: "Or call the RSVP team". */
  readonly isSecondWay?: boolean | undefined;
}

/**
 * The RSVP team's number as a card to press (Rsvp-Problem), with the hours somebody answers. Without a number it says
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
        "flex w-full items-center gap-3.5 rounded-xl bg-surface-elevated px-4.5 py-3.5 text-left",
        focusRingStyles,
      )}
    >
      <span className="on-peacock flex size-12 shrink-0 items-center justify-center rounded-full bg-surface text-primary">
        <SiteIcon name="phone" />
      </span>
      <span className="flex min-w-0 flex-col">
        <span className={textStyles({ variant: "subheading" })}>
          {isSecondWay ? help.orCall : help.callTeam}
        </span>
        <span className={textStyles({ variant: "bodySmall", tone: "muted" })}>
          {[displayPhone(contact.phone), contact.hours].filter((part) => part !== null).join(", ")}
        </span>
      </span>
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
      className={cn(
        linkLabelStyles({ variant: "standalone", textVariant: "bodySmall" }),
        focusRingStyles,
        "flex min-h-touch items-center self-center rounded-sm",
      )}
    >
      {help.call}
    </a>
  );
}
