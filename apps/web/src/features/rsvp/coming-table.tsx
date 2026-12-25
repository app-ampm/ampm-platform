import { cn, functionLook, focusRingStyles, textStyles } from "@ampm/ui/styles";

import { ArchImage } from "@/components/site/arch-image";

import { TakeOff, type ComingProps } from "./coming-cards";
import { FunctionPill } from "./function-toggle";
import type { Person, RsvpFunction } from "./people";
import { useRsvpCopy } from "./rsvp-copy";
import { dayAndTime } from "./rsvp-format";

/** A function over its column: its drawing, its name and when it starts. */
function FunctionHead({ fn }: { readonly fn: RsvpFunction }) {
  const copy = useRsvpCopy();
  return (
    <th scope="col" className="min-w-32 px-2 pb-4 align-bottom font-normal">
      <span className="flex flex-col items-center gap-1.5">
        <ArchImage
          name={functionLook({ key: fn.kind }).scene}
          width={96}
          height={104}
          edge="gold"
        />
        <span className={cn(textStyles({ variant: "heading", align: "center" }), "text-xl")}>
          {fn.name}
        </span>
        <span className={textStyles({ variant: "caption", tone: "muted", align: "center" })}>
          {dayAndTime(fn, copy)}
        </span>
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
    <tr className="border-t border-subtle">
      <th scope="row" className="py-3 pr-4 text-left font-normal">
        <span className={cn(textStyles({ variant: "subheading" }), "block text-lg")}>{name}</span>
        <span className={textStyles({ variant: "bodySmall", tone: "muted" })}>
          {copy.ages[ageBand]}
        </span>
        {isBrought ? <TakeOff name={name} onPress={() => onRemove(id)} /> : null}
      </th>
      {places.map(({ fn, isComing }) => (
        <td key={fn.id} className="px-2 py-3 text-center">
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
 * Who comes to what at a desk: a table with a row for each person and a column for each function (Rsvp-Laptop). More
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
      className={cn(
        "overflow-x-auto rounded-3xl bg-surface-elevated px-7 pb-2 pt-6",
        focusRingStyles,
      )}
    >
      <table className="w-full border-collapse">
        <thead>
          <tr>
            <th scope="col" className="w-36">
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
