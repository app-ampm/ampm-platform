import {
  cn,
  functionLook,
  functionScopeStyles,
  focusRingStyles,
  textStyles,
} from "@ampm/ui/styles";
import { SiteIcon } from "@ampm/web-forms";

import type { RsvpFunction } from "./people";
import { useRsvpCopy } from "./rsvp-copy";

export interface FunctionToggleProps {
  readonly fn: Pick<RsvpFunction, "name" | "kind">;
  /** Whose answer it is, for a screen reader: every person has the same functions. */
  readonly person: string;
  readonly isComing: boolean;
  readonly onChange: (isComing: boolean) => void;
}

const MOVES = "transition-colors duration-base motion-reduce:transition-none";
/** A function's own colour and the ink on it. */
export const functionTone = ({ kind }: Pick<RsvpFunction, "kind">): string =>
  cn(functionScopeStyles[functionLook({ key: kind }).colour], "text-primary");
const toneOf = (fn: FunctionToggleProps["fn"], isComing: boolean): string =>
  isComing ? cn(functionTone(fn), "bg-surface") : "";

/**
 * One function for one person, as the tile a phone shows: in the function's colour with a tick while they come, pale
 * with a plus while they don't. The mark and the pressed state say it too, never the colour alone.
 *
 *   <FunctionTile fn={sangeet} person="Rohan" isComing onChange={…} />
 */
export function FunctionTile({ fn, person, isComing, onChange }: FunctionToggleProps) {
  const tone = toneOf(fn, isComing);
  return (
    <button
      type="button"
      aria-pressed={isComing}
      aria-label={`${fn.name}, ${person}`}
      onClick={() => onChange(!isComing)}
      className={cn(
        "flex h-18 min-w-0 flex-col items-center justify-center gap-0.5 rounded px-0.5",
        focusRingStyles,
        MOVES,
        tone || "bg-track text-muted",
      )}
    >
      <SiteIcon name={isComing ? "check" : "plus"} className="size-4.5" />
      <span
        className={cn(
          textStyles({ variant: "caption", tone: "inherit", align: "center" }),
          "line-clamp-2 max-w-full break-words leading-tight",
        )}
      >
        {fn.name}
      </span>
    </button>
  );
}

/**
 * The same answer as a cell of a desk's table: a pill that says Yes in the function's colour, or No in outline.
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
        "inline-flex h-12 w-28 items-center justify-center gap-2 rounded-full border-1.5",
        focusRingStyles,
        MOVES,
        isComing ? "border-transparent" : "border-strong",
        toneOf(fn, isComing),
      )}
    >
      <SiteIcon name={isComing ? "check" : "plus"} className="size-4" />
      <span className={textStyles({ variant: "label", tone: "inherit" })}>{word}</span>
    </button>
  );
}
