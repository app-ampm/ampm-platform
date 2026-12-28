import { cn, flatTintStyles, textStyles } from "@ampm/ui/styles";

import { FormButton } from "./form-button";

/** The words round a code shown on the page. */
export interface ShownCodeWords {
  readonly shownTitle: string;
  readonly useShown: string;
  /** What the code does not prove. */
  readonly shownCaption: string;
}

export interface ShownCodeProps {
  readonly code: string;
  readonly words: ShownCodeWords;
  /** The field already holds this code: "Use this code" has nothing left to do. */
  readonly isUsed: boolean;
  readonly onUse: () => void;
}

/**
 * The code itself where a form cannot send it (the hotel form's on-screen mode, D-174; the demo form in development): large and spaced, one step in
 * from the card, with "Use this code" to fill the field, as client sign-in's stand-in for the SMS shows it.
 * A screen reader hears the digits one by one (a spaced copy; the large one is for sight only). The
 * caption says what the code does not prove.
 *
 *   <ShownCode words={COPY} code={issued.code} isUsed={code === issued.code} onUse={() => setCode(issued.code)} />
 */
export function ShownCode({ code, words, isUsed, onUse }: ShownCodeProps) {
  return (
    <div className={cn(flatTintStyles, "flex flex-col gap-2 rounded-lg px-4 py-3.5")}>
      <p className={textStyles({ variant: "label", tone: "primary" })}>{words.shownTitle}</p>
      <div className="flex flex-row flex-wrap items-center justify-between gap-3">
        <p
          className={cn(
            textStyles({ variant: "data", tone: "primary" }),
            "text-3xl tracking-widest lg:text-3xl",
          )}
        >
          <span aria-hidden>{code}</span>
          <span className="sr-only">{code.split("").join(" ")}</span>
        </p>
        <FormButton variant="secondary" onClick={onUse} isDisabled={isUsed}>
          {words.useShown}
        </FormButton>
      </div>
      <p className={textStyles({ variant: "caption", tone: "muted" })}>{words.shownCaption}</p>
    </div>
  );
}
