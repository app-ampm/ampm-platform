import { cn, focusRingStyles, textStyles } from "@ampm/ui/styles";
import { SiteIcon } from "@ampm/web-forms";

import type { RsvpFunction } from "./people";
import { useRsvpCopy } from "./rsvp-copy";

export interface FunctionToggleProps {
  readonly fn: Pick<RsvpFunction, "name">;
  /** Whose answer it is, for a screen reader: every person has the same functions. */
  readonly person: string;
  readonly isComing: boolean;
  readonly onChange: (isComing: boolean) => void;
}

/** Brown inside a gold line while they come, a plain line while they don't. */
const answerStyles = (isComing: boolean): string =>
  cn(
    "border transition-colors duration-base motion-reduce:transition-none",
    focusRingStyles,
    isComing
      ? "border-brand bg-highlight text-highlight-ink hover:bg-highlight/90"
      : "border-strong text-body hover:bg-surface-inset",
  );

/**
 * One function for one person, as the tile a phone shows: a gold tick while they come, a cross while they don't. The
 * mark and the pressed state say it too, never the colour alone (AmRsvp2).
 *
 *   <FunctionTile fn={sangeet} person="Rohan" isComing onChange={…} />
 */
export function FunctionTile({ fn, person, isComing, onChange }: FunctionToggleProps) {
  return (
    <button
      type="button"
      aria-pressed={isComing}
      aria-label={`${fn.name}, ${person}`}
      onClick={() => onChange(!isComing)}
      className={cn(
        "flex min-h-14.5 min-w-0 flex-col items-center justify-center gap-0.5 rounded py-1.5",
        answerStyles(isComing),
      )}
    >
      <SiteIcon
        name={isComing ? "check" : "x"}
        className={isComing ? "size-4 text-accent" : "size-4"}
      />
      <span
        className={cn(
          textStyles({ variant: "caption", tone: "inherit", weight: "semibold", align: "center" }),
          "line-clamp-2 max-w-full break-words leading-tight",
        )}
      >
        {fn.name}
      </span>
    </button>
  );
}

/**
 * The same answer as a cell of a desk's table: a pill that says Yes behind a tick, or No in outline (ARsvp2).
 *
 *   <FunctionPill fn={sangeet} person="Rohan" isComing={false} onChange={…} />
 */
export function FunctionPill({ fn, person, isComing, onChange }: FunctionToggleProps) {
  const { coming } = useRsvpCopy();
  const word = isComing ? coming.yes : coming.no;
  return (
    <button
      type="button"
      aria-pressed={isComing}
      aria-label={`${word}, ${fn.name}, ${person}`}
      onClick={() => onChange(!isComing)}
      className={cn(
        "flex h-12 w-full items-center justify-center gap-2 rounded-full",
        answerStyles(isComing),
      )}
    >
      {isComing ? <SiteIcon name="check" className="size-4 text-accent" /> : null}
      <span className={textStyles({ variant: "label", tone: "inherit" })}>{word}</span>
    </button>
  );
}
