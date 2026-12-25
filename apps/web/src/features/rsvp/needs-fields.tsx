import { cn, focusRingStyles, linkLabelStyles, textStyles } from "@ampm/ui/styles";
import { SiteIcon, TextAreaField } from "@ampm/web-forms";
import { RSVP_NEEDS_MAX } from "@ampm/core";

import type { Person } from "./people";
import { useRsvpCopy } from "./rsvp-copy";
import type { Needs } from "./rsvp-draft";

interface NeedsButtonProps {
  readonly person: Person;
  readonly isOpen: boolean;
  /** The id of the fields it opens. */
  readonly controls: string;
  readonly onPress: () => void;
}

/** "Add an allergy or need", or on gold what was written (Rsvp-4-Meals); a press opens the fields under it. */
export function NeedsButton({ person, isOpen, controls, onPress }: NeedsButtonProps) {
  const { meals } = useRsvpCopy();
  const { name, needs } = person;
  const written = [needs.allergies, needs.help].map((text) => text.trim()).filter(Boolean);
  const isWritten = written.length > 0;
  const words = isWritten ? written.join(", ") : meals.addNeeds;
  return (
    <button
      type="button"
      aria-expanded={isOpen}
      aria-controls={controls}
      aria-label={`${words}, ${meals.needsOf(name)}`}
      onClick={onPress}
      className={cn("ml-auto flex min-h-touch min-w-0 items-center rounded-full", focusRingStyles)}
    >
      {isWritten ? (
        <span className="on-gold flex h-9 min-w-0 items-center gap-1.5 rounded-full bg-surface px-3 text-primary">
          <SiteIcon name="alert-triangle" className="size-4" />
          <span className={cn(textStyles({ variant: "label", tone: "inherit" }), "truncate")}>
            {words}
          </span>
        </span>
      ) : (
        <span className={linkLabelStyles({ variant: "standalone", textVariant: "bodySmall" })}>
          {words}
        </span>
      )}
    </button>
  );
}

export interface NeedsFieldsProps {
  readonly id: string;
  readonly person: Person;
  readonly onChange: (change: Partial<Needs>) => void;
}

/** What the hospitality team has to know of somebody, in their own words. */
export function NeedsFields({ id, person: { needs, isBrought }, onChange }: NeedsFieldsProps) {
  const { meals } = useRsvpCopy();
  // As a native maxlength would: the page has no other limit to explain.
  const cut = (text: string) => text.slice(0, RSVP_NEEDS_MAX);
  return (
    <div id={id} className="flex flex-col gap-4 lg:grid lg:grid-cols-2">
      <TextAreaField
        id={`${id}-allergies`}
        label={meals.allergies}
        help={isBrought ? undefined : meals.allergiesHelp}
        rows={2}
        value={needs.allergies}
        onChange={({ target }) => onChange({ allergies: cut(target.value) })}
      />
      <TextAreaField
        id={`${id}-help`}
        label={meals.help}
        help={meals.helpHelp}
        rows={2}
        value={needs.help}
        onChange={({ target }) => onChange({ help: cut(target.value) })}
      />
    </div>
  );
}
