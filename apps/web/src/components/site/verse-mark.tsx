import { cn, textStyles } from "@ampm/ui/styles";

export interface VerseMarkProps {
  /** Its size, where it is not 30: `text-5xl`, `text-2xl`. */
  readonly className?: string | undefined;
}

/**
 * The product's name as the kit writes it: "AMPM" in ivory and "verse" slanted in gold. The company's own name, AMPM,
 * is the Wordmark. It is text and no heading; inside one it takes that heading's size.
 *
 *   <p><VerseMark /></p>
 *   <h1><VerseMark className="text-6.5xl" /></h1>
 */
export function VerseMark({ className }: VerseMarkProps) {
  return (
    // Named whole: a screen reader would read its two parts apart.
    <span role="img" aria-label="AMPMverse" className="inline-block">
      <span
        aria-hidden
        className={cn(textStyles({ variant: "wordmark" }), "whitespace-nowrap text-3xl", className)}
      >
        AMPM
        <span className="font-display-italic text-accent">verse</span>
      </span>
    </span>
  );
}
