import { cn, textStyles } from "@ampm/ui/styles";

import type { PersonComing } from "./coming";
import { FunctionArch } from "./function-toggle";
import { useRsvpCopy } from "./rsvp-copy";
import type { ComingAnswer } from "./rsvp-draft";

export interface ComingProps {
  readonly people: readonly PersonComing[];
  readonly onAnswer: (answer: ComingAnswer) => void;
}

/** "All four", "3 of 4", "Not coming". */
function Summary({ asked, coming }: Pick<PersonComing, "asked" | "coming">) {
  const { coming: copy } = useRsvpCopy();
  const words =
    coming === asked ? copy.all(asked) : coming === 0 ? copy.none : copy.some(coming, asked);
  return (
    <p className={cn(textStyles({ variant: "label", tone: "accent" }), "ml-auto shrink-0")}>
      {words}
    </p>
  );
}

interface PersonProps extends Pick<ComingProps, "onAnswer"> {
  readonly person: PersonComing;
}

/** An arch for each function they are asked to. */
function Arches({ person: { guest, name, places }, onAnswer }: PersonProps) {
  return (
    <div className="grid max-w-sm grid-cols-4 gap-x-1 gap-y-2.5">
      {places.map(({ fn, isComing }) =>
        isComing === null ? null : (
          <FunctionArch
            key={fn.id}
            {...{ fn, isComing }}
            person={name}
            onChange={(next) => onAnswer({ guestId: guest.id, functionId: fn.id, isComing: next })}
          />
        ),
      )}
    </div>
  );
}

function PersonCard({ person, onAnswer }: PersonProps) {
  const { coming: copy } = useRsvpCopy();
  const { guest, name } = person;
  const heading = `rsvp-person-${guest.id}`;
  return (
    <li
      aria-labelledby={heading}
      className="flex flex-col gap-2 rounded-lg bg-surface-elevated px-2.5 py-3"
    >
      <div className="flex items-baseline gap-2 px-1">
        <h2
          id={heading}
          className={cn(textStyles({ variant: "subheading" }), "min-w-0 break-words")}
        >
          {name}
        </h2>
        <p className={textStyles({ variant: "bodySmall", tone: "muted" })}>
          {copy.ages[guest.ageBand]}
        </p>
        <Summary {...person} />
      </div>
      <Arches {...{ person, onAnswer }} />
    </li>
  );
}

/**
 * Who comes to what on a phone: a card for each person with an arch for each function (Rsvp-3-Coming).
 *
 *   <ComingCards people={people} onAnswer={answer} />
 */
export function ComingCards({ people, onAnswer }: ComingProps) {
  return (
    <ul className="flex flex-col gap-2.5">
      {people.map((person) => (
        <PersonCard key={person.guest.id} {...{ person, onAnswer }} />
      ))}
    </ul>
  );
}
