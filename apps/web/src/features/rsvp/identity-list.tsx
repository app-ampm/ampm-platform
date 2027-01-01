import { cn, textStyles } from "@ampm/ui/styles";
import { SiteIcon } from "@ampm/web-forms";

import type { AskedPerson } from "./identity";
import { RowWords, ruledRowStyles } from "./line-list";
import { useRsvpCopy } from "./rsvp-copy";

/**
 * Everybody who is asked for an ID, and whose AMPM has (ARsvpId). The words say it; the mark beside them only
 * underlines it.
 *
 *   <IdentityList people={askedForIdentity(household)} />
 */
export function IdentityList({ people }: { readonly people: readonly AskedPerson[] }) {
  const { identity } = useRsvpCopy();
  return (
    <ul>
      {people.map(({ id, name, isReceived }) => (
        <li key={id} className={ruledRowStyles}>
          <RowWords title={name} />
          <span className="flex shrink-0 items-center gap-2">
            <SiteIcon name={isReceived ? "check" : "alert-circle"} className="size-4 text-accent" />
            <span
              className={cn(
                textStyles({ variant: "label", tone: isReceived ? "primary" : "accent" }),
              )}
            >
              {isReceived ? identity.here : identity.due}
            </span>
          </span>
        </li>
      ))}
    </ul>
  );
}
