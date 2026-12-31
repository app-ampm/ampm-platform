import { cn, textStyles } from "@ampm/ui/styles";

import type { Person } from "./people";
import { useRsvpCopy } from "./rsvp-copy";
import { listed } from "./rsvp-format";

/** How many of their functions they come to: "All four", "3 of 4". */
function Count({ asked, coming }: Pick<Person, "asked" | "coming">) {
  const { coming: copy } = useRsvpCopy();
  if (coming === 0) return null;
  return (
    <p className={cn(textStyles({ variant: "bodySmall" }), "ml-auto shrink-0")}>
      {coming === asked ? copy.all(asked) : copy.some(coming, asked)}
    </p>
  );
}

/** What somebody answered, in words. */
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
    <li className="flex items-center gap-4 border-b border-subtle py-3 last:border-b-0">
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
      <Count {...person} />
    </li>
  );
}

export interface ReplyCardProps {
  readonly people: readonly Person[];
}

/**
 * Everybody's answers on one card (Rsvp-6-Review): what they eat, and how many functions they come to.
 *
 *   <ReplyCard people={people} />
 */
export function ReplyCard({ people }: ReplyCardProps) {
  return (
    <div className="rounded-lg bg-surface-elevated px-4 py-1.5 text-left">
      <ul>
        {people.map((person) => (
          <PersonLine key={person.id} person={person} />
        ))}
      </ul>
    </div>
  );
}
