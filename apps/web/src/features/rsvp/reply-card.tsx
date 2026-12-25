import { cn, textStyles } from "@ampm/ui/styles";

import { ArchShape } from "./arch-shape";
import { functionTone } from "./function-toggle";
import type { Person, Place, RsvpFunction } from "./people";
import { useRsvpCopy } from "./rsvp-copy";
import { listed } from "./rsvp-format";

/** A small arch in the function's colour, pale for somebody who doesn't come to it. */
function MiniArch({ fn, isComing }: { readonly fn: RsvpFunction; readonly isComing: boolean }) {
  return (
    <ArchShape
      width={27}
      height={34}
      className={cn("h-9 w-7", isComing ? cn(functionTone(fn), "fill-surface") : "fill-track")}
    />
  );
}

/** An arch for each function, in their order; an empty place where they are not asked. */
function Arches({ places }: { readonly places: readonly Place[] }) {
  return (
    <div aria-hidden className="ml-auto flex shrink-0 gap-1.5">
      {places.map(({ fn, isComing }) =>
        isComing === null ? (
          <span key={fn.id} className="w-7" />
        ) : (
          <MiniArch key={fn.id} {...{ fn, isComing }} />
        ),
      )}
    </div>
  );
}

/** What somebody answered in words: the arches say it by colour alone. */
function useAnswerLines({ places, coming, food, needs }: Person): readonly string[] {
  const { check, meals, locale } = useRsvpCopy();
  if (coming === 0) return [check.notComing];
  const not = places.filter(({ isComing }) => isComing === false).map(({ fn }) => fn.name);
  const { allergies, help } = needs;
  return [
    ...(food === null ? [] : [meals.foods[food]]),
    ...(not.length === 0 ? [] : [check.notTo(listed(not, locale))]),
    ...(allergies.trim() === "" ? [] : [check.allergies(allergies.trim())]),
    ...(help.trim() === "" ? [] : [check.help(help.trim())]),
  ];
}

function PersonLine({ person }: { readonly person: Person }) {
  return (
    <li className="flex items-center gap-4 border-b border-subtle py-3">
      <div className="flex min-w-0 flex-col">
        <p className={cn(textStyles({ variant: "subheading" }), "break-words")}>{person.name}</p>
        {useAnswerLines(person).map((line) => (
          <p
            key={line}
            className={cn(textStyles({ variant: "bodySmall", tone: "muted" }), "break-words")}
          >
            {line}
          </p>
        ))}
      </div>
      <Arches places={person.places} />
    </li>
  );
}

export interface ReplyCardProps {
  readonly people: readonly Person[];
  readonly functions: readonly RsvpFunction[];
}

/**
 * Everybody's answers on one card (Rsvp-6-Review): what they eat, and an arch for each function with its name under
 * them.
 *
 *   <ReplyCard people={people} functions={household.functions} />
 */
export function ReplyCard({ people, functions }: ReplyCardProps) {
  return (
    <div className="rounded-xl bg-surface-elevated px-4 pb-4 pt-1.5 text-left">
      <ul>
        {people.map((person) => (
          <PersonLine key={person.id} person={person} />
        ))}
      </ul>
      <ul aria-hidden className="flex flex-wrap gap-x-4 gap-y-2 pt-3">
        {functions.map((fn) => (
          <li key={fn.id} className="flex items-center gap-1.5">
            <ArchShape
              width={27}
              height={34}
              className={cn("h-4 w-3.5 fill-surface", functionTone(fn))}
            />
            <span className={textStyles({ variant: "caption", tone: "muted" })}>{fn.name}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
