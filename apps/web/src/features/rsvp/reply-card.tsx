import { cn, textStyles } from "@ampm/ui/styles";

import { RowWords, ruledRowStyles } from "./line-list";
import type { Person } from "./people";
import { useRsvpCopy } from "./rsvp-copy";
import { listed } from "./rsvp-format";

/** How many of their functions they come to: "All four", "3 of 4". */
function Count({ asked, coming }: Pick<Person, "asked" | "coming">) {
  const { coming: copy } = useRsvpCopy();
  if (coming === 0) return null;
  return (
    <p className={cn(textStyles({ variant: "bodySmall", tone: "body" }), "ml-auto shrink-0")}>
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
    <li className={ruledRowStyles}>
      <RowWords title={person.name} lines={useAnswerLines(person)} />
      <Count {...person} />
    </li>
  );
}

export interface ReplyCardProps {
  readonly people: readonly Person[];
}

/**
 * Everybody's answers in ruled rows (ARsvpReview): what they eat, and how many functions they come to.
 *
 *   <ReplyCard people={people} />
 */
export function ReplyCard({ people }: ReplyCardProps) {
  return (
    <ul>
      {people.map((person) => (
        <PersonLine key={person.id} person={person} />
      ))}
    </ul>
  );
}
