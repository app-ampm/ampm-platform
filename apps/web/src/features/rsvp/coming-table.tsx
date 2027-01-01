import { cn, focusRingStyles, textStyles } from "@ampm/ui/styles";

import { TakeOff, type ComingProps } from "./coming-cards";
import { FunctionPill } from "./function-toggle";
import type { Person, RsvpFunction } from "./people";
import { useRsvpCopy } from "./rsvp-copy";
import { dayAndTime } from "./rsvp-format";

/** A function over its column: its name and when it starts. */
function FunctionHead({ fn }: { readonly fn: RsvpFunction }) {
  const copy = useRsvpCopy();
  return (
    <th scope="col" className="min-w-32 px-1.5 pb-4 align-bottom font-normal">
      <span className={cn(textStyles({ variant: "heading", align: "center" }), "block")}>
        {fn.name}
      </span>
      <span
        className={cn(
          textStyles({ variant: "caption", tone: "body", align: "center" }),
          "block pt-1 lg:text-xs",
        )}
      >
        {dayAndTime(fn, copy)}
      </span>
    </th>
  );
}

function PersonRow({
  person,
  onAnswer,
  onRemove,
}: Omit<ComingProps, "people"> & { readonly person: Person }) {
  const { coming: copy } = useRsvpCopy();
  const { id, name, ageBand, isBrought, places } = person;
  return (
    <tr className="border-y border-subtle">
      <th scope="row" className="py-3 pr-4 text-left font-normal">
        <span className={cn(textStyles({ variant: "subheading" }), "block break-words text-lg")}>
          {name}
        </span>
        <span className={cn(textStyles({ variant: "bodySmall", tone: "body" }), "lg:text-sm")}>
          {copy.ages[ageBand]}
        </span>
        {isBrought ? <TakeOff name={name} onPress={() => onRemove(id)} /> : null}
      </th>
      {places.map(({ fn, isComing }) => (
        <td key={fn.id} className="px-1.5 py-3 text-center">
          {isComing === null ? (
            <span className={textStyles({ tone: "muted" })}>
              <span aria-hidden>–</span>
              <span className="sr-only">{copy.notAsked}</span>
            </span>
          ) : (
            <FunctionPill
              {...{ fn, isComing }}
              person={name}
              onChange={(next) => onAnswer({ guestId: id, functionId: fn.id, isComing: next })}
            />
          )}
        </td>
      ))}
    </tr>
  );
}

/**
 * Who comes to what at a desk: a table with a row for each person and a column for each function (ARsvp2). More
 * functions than fit scroll sideways inside it.
 *
 *   <ComingTable people={people} functions={household.functions} onAnswer={answer} onRemove={takeOff} />
 */
export function ComingTable({
  people,
  functions,
  ...presses
}: ComingProps & { readonly functions: readonly RsvpFunction[] }) {
  const { coming: copy } = useRsvpCopy();
  return (
    <div
      role="region"
      aria-label={copy.table}
      tabIndex={0}
      className={cn("overflow-x-auto rounded-sm", focusRingStyles)}
    >
      <table className="w-full border-collapse">
        <thead>
          <tr>
            <th scope="col" className="w-1/5 min-w-28">
              <span className="sr-only">{copy.who}</span>
            </th>
            {functions.map((fn) => (
              <FunctionHead key={fn.id} fn={fn} />
            ))}
          </tr>
        </thead>
        <tbody>
          {people.map((person) => (
            <PersonRow key={person.id} person={person} {...presses} />
          ))}
        </tbody>
      </table>
    </div>
  );
}
