import { cn, textStyles } from "@ampm/ui/styles";

import { FormButton } from "@/components/form/form-button";

import { FunctionArch } from "./function-toggle";
import type { Person } from "./people";
import { useRsvpCopy } from "./rsvp-copy";
import type { ComingAnswer } from "./rsvp-draft";

export interface ComingProps {
  readonly people: readonly Person[];
  readonly onAnswer: (answer: ComingAnswer) => void;
  /** Takes off somebody the household brings. */
  readonly onRemove: (id: string) => void;
}

/** "All four", "3 of 4", "Not coming". */
function Summary({ asked, coming }: Pick<Person, "asked" | "coming">) {
  const { coming: copy } = useRsvpCopy();
  const words =
    coming === asked ? copy.all(asked) : coming === 0 ? copy.none : copy.some(coming, asked);
  return (
    <p className={cn(textStyles({ variant: "label", tone: "accent" }), "ml-auto shrink-0")}>
      {words}
    </p>
  );
}

interface PersonProps extends Omit<ComingProps, "people"> {
  readonly person: Person;
}

/** An arch for each function they are asked to. */
function Arches({ person: { id, name, places }, onAnswer }: Omit<PersonProps, "onRemove">) {
  return (
    <div className="grid max-w-sm grid-cols-4 gap-x-1 gap-y-2.5">
      {places.map(({ fn, isComing }) =>
        isComing === null ? null : (
          <FunctionArch
            key={fn.id}
            {...{ fn, isComing }}
            person={name}
            onChange={(next) => onAnswer({ guestId: id, functionId: fn.id, isComing: next })}
          />
        ),
      )}
    </div>
  );
}

/** Takes off somebody the household brings, under their answers. */
export function TakeOff({
  name,
  onPress,
}: {
  readonly name: string;
  readonly onPress: () => void;
}) {
  const { bring } = useRsvpCopy();
  return (
    <span className="flex px-1">
      <FormButton variant="link" size="sm" label={bring.removeOf(name)} onClick={onPress}>
        {bring.remove}
      </FormButton>
    </span>
  );
}

function PersonCard({ person, onAnswer, onRemove }: PersonProps) {
  const { coming: copy } = useRsvpCopy();
  const { id, name, ageBand, isBrought } = person;
  const heading = `rsvp-person-${id}`;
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
        <p className={textStyles({ variant: "bodySmall", tone: "muted" })}>{copy.ages[ageBand]}</p>
        <Summary {...person} />
      </div>
      <Arches {...{ person, onAnswer }} />
      {isBrought ? <TakeOff name={name} onPress={() => onRemove(id)} /> : null}
    </li>
  );
}

/**
 * Who comes to what on a phone: a card for each person with an arch for each function (Rsvp-3-Coming).
 *
 *   <ComingCards people={people} onAnswer={answer} onRemove={takeOff} />
 */
export function ComingCards({ people, ...presses }: ComingProps) {
  return (
    <ul className="flex flex-col gap-2.5">
      {people.map((person) => (
        <PersonCard key={person.id} person={person} {...presses} />
      ))}
    </ul>
  );
}
