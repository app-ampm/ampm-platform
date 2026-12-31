import { cn, textStyles } from "@ampm/ui/styles";

import { EXPERTISE_COPY, SAMPLE_CUES } from "./expertise-content";

/** A few lines of an invented evening, as the team's sheet has them: an example, and said to be one. */
export function SampleCues({ className }: { readonly className?: string | undefined }) {
  return (
    <figure
      className={cn(
        "on-night flex flex-col gap-3.5 rounded bg-surface px-6 py-8 text-primary md:px-10 md:py-9",
        className,
      )}
    >
      <figcaption className={textStyles({ variant: "bodySmall", tone: "muted" })}>
        {EXPERTISE_COPY.cuesTitle}
      </figcaption>
      <ol>
        {SAMPLE_CUES.map(({ at, what }) => (
          <li
            key={at}
            className="flex flex-wrap items-baseline gap-x-6 border-t border-subtle py-3.5"
          >
            <span
              className={cn(
                textStyles({ variant: "title", tone: "accent" }),
                "w-20 shrink-0 text-3xl tabular-nums",
              )}
            >
              {at}
            </span>
            <span className={cn(textStyles(), "min-w-32 flex-1")}>{what}</span>
          </li>
        ))}
      </ol>
    </figure>
  );
}
