import type { AnswerLine } from "@ampm/core";
import { cn, textStyles } from "@ampm/ui/styles";

/**
 * Questions and answers read back as a definition list, a rule under each (Hotel-4-Review): the question
 * muted, the answer strong; side by side from a tablet, the answer under its question on a phone.
 *
 *   <AnswerLines lines={answers.lines} />
 */
export function AnswerLines({ lines }: { readonly lines: readonly AnswerLine[] }) {
  return (
    <dl className="flex flex-col">
      {lines.map((line) => (
        <div
          key={line.label}
          className="flex min-w-0 flex-col gap-0.5 border-b border-subtle py-2.5 last:border-b-0 md:flex-row md:gap-4"
        >
          <dt
            className={cn(
              textStyles({ variant: "bodySmall", tone: "muted" }),
              "min-w-0 break-words md:w-2/5 md:shrink-0",
            )}
          >
            {line.label}
          </dt>
          <dd
            className={cn(
              textStyles({ variant: "subheading", tone: "primary" }),
              "min-w-0 flex-1 break-words",
            )}
          >
            {line.value}
          </dd>
        </div>
      ))}
    </dl>
  );
}
