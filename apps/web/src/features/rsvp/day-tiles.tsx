import { cn, textStyles } from "@ampm/ui/styles";

import { functionTone } from "./function-toggle";
import type { RsvpFunction } from "./people";
import { useRsvpCopy } from "./rsvp-copy";
import { shortDay, shortTime } from "./rsvp-format";

/**
 * The functions the household comes to, each on a tile in its colour with the day and the time (Rsvp-7-Done).
 *
 *   <DayTiles functions={coming} />
 */
export function DayTiles({ functions }: { readonly functions: readonly RsvpFunction[] }) {
  const copy = useRsvpCopy();
  return (
    <ul className="grid w-full grid-cols-4 gap-2">
      {functions.map((fn) => (
        <li
          key={fn.id}
          className={cn(
            functionTone(fn),
            "flex h-28 min-w-0 flex-col items-center justify-end rounded bg-surface px-0.5 pb-3",
          )}
        >
          {[shortDay(fn.date, copy.locale), shortTime(fn.startTime, copy)]
            .filter((line) => line !== null)
            .map((line) => (
              <span
                key={line}
                className={cn(
                  textStyles({ variant: "caption", tone: "inherit", align: "center" }),
                  "leading-tight",
                )}
              >
                {line}
              </span>
            ))}
          <span
            className={cn(
              textStyles({ variant: "heading", tone: "inherit", align: "center" }),
              "line-clamp-2 max-w-full break-words pt-1 text-sm leading-tight md:text-base",
            )}
          >
            {fn.name}
          </span>
        </li>
      ))}
    </ul>
  );
}
