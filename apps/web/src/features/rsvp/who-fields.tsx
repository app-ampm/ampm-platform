import { MOBILE_PREFIX, TextField } from "@ampm/web-forms";

import { useRsvpCopy } from "./rsvp-copy";
import { useRsvpSite } from "./rsvp-provider";

export interface WhoFieldsProps {
  readonly errors: Readonly<Record<string, string>>;
  /** After a change of either: whoever was found with the old ones is let go. */
  readonly onChange?: (() => void) | undefined;
}

/**
 * The name and the number AMPM looks for (Rsvp-2-Household), kept as they are typed. "+91" stands before the number
 * until somebody types a country's code of their own.
 *
 *   <WhoFields errors={refused.errors} />
 */
export function WhoFields({ errors, onChange }: WhoFieldsProps) {
  const { who } = useRsvpCopy();
  const { draft, setWho } = useRsvpSite();
  const set = (patch: Partial<typeof draft.who>) => {
    setWho({ ...draft.who, ...patch });
    onChange?.();
  };
  const isAbroad = draft.who.phone.trimStart().startsWith("+");
  return (
    <>
      <TextField
        id="rsvp-name"
        label={who.name}
        value={draft.who.name}
        onChange={(event) => set({ name: event.target.value })}
        required
        autoComplete="name"
        error={errors["name"]}
      />
      <TextField
        id="rsvp-phone"
        label={who.phone}
        value={draft.who.phone}
        onChange={(event) => set({ phone: event.target.value })}
        prefixText={isAbroad ? undefined : MOBILE_PREFIX}
        type="tel"
        inputMode="tel"
        autoComplete="tel"
        required
        help={who.phoneHelp}
        error={errors["phone"]}
      />
    </>
  );
}
