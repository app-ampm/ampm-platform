import { TextAreaField } from "@ampm/web-forms";
import { RSVP_NEEDS_MAX } from "@ampm/core";

import type { Person } from "./people";
import { PlusButton } from "./plus-button";
import { useRsvpCopy } from "./rsvp-copy";
import type { Needs } from "./rsvp-draft";

interface NeedsButtonProps {
  readonly person: Person;
  readonly isOpen: boolean;
  /** The id of the fields it opens. */
  readonly controls: string;
  readonly onPress: () => void;
}

/** "Add an allergy or need", or behind a tick what was written (ARsvpMeals); a press opens the fields under it. */
export function NeedsButton({ person, isOpen, controls, onPress }: NeedsButtonProps) {
  const { meals } = useRsvpCopy();
  const { name, needs } = person;
  const written = [needs.allergies, needs.help].map((text) => text.trim()).filter(Boolean);
  const isWritten = written.length > 0;
  const words = isWritten ? written.join(", ") : meals.addNeeds;
  return (
    <PlusButton
      icon={isWritten ? "check" : "plus"}
      aria-expanded={isOpen}
      aria-controls={controls}
      aria-label={`${words}, ${meals.needsOf(name)}`}
      onClick={onPress}
    >
      {words}
    </PlusButton>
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
    <div id={id} className="flex flex-col gap-4 pb-3">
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
