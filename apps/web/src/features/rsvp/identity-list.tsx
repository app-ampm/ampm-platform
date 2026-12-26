import { cn, textStyles } from "@ampm/ui/styles";
import { SiteIcon } from "@ampm/web-forms";

import type { AskedPerson } from "./identity";
import { useRsvpCopy } from "./rsvp-copy";

/**
 * Everybody who is asked for an ID, and whose AMPM has. The words say it; the tick only underlines them.
 *
 *   <IdentityList people={askedForIdentity(household)} />
 */
export function IdentityList({ people }: { readonly people: readonly AskedPerson[] }) {
  const { identity } = useRsvpCopy();
  return (
    <ul className="w-full rounded-xl bg-surface-elevated px-4 text-left">
      {people.map(({ id, name, isReceived }) => (
        <li
          key={id}
          className="flex min-h-14 items-center gap-3.5 border-b border-subtle py-2.5 last:border-b-0"
        >
          <SiteIcon name={isReceived ? "check" : "clock"} className="text-accent" />
          <span className="flex min-w-0 flex-col">
            <span className={cn(textStyles({ tone: "primary" }), "break-words")}>{name}</span>
            <span className={textStyles({ variant: "bodySmall", tone: "muted" })}>
              {isReceived ? identity.here : identity.due}
            </span>
          </span>
        </li>
      ))}
    </ul>
  );
}
