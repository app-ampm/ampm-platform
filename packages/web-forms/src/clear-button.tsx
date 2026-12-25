import { buttonLabelStyles, buttonStyles, cn } from "@ampm/ui/styles";

export interface ClearButtonProps {
  readonly label: string;
  /** The question's own id, so the button says what it clears. */
  readonly legendId: string;
  /** Takes the answer back; focus belongs on the first choice then, so a keyboard can choose again. */
  readonly onClear: () => void;
}

/**
 * Takes a one-of choice back to no answer, which its radios alone cannot do.
 *
 *   <ClearButton label="We don’t know yet" legendId="arrival-legend" onClear={clear} />
 */
export function ClearButton({ label, legendId, onClear }: ClearButtonProps) {
  return (
    <button
      type="button"
      onClick={onClear}
      aria-describedby={legendId}
      className={cn(buttonStyles({ variant: "ghost", size: "sm" }), "self-start")}
    >
      <span className={buttonLabelStyles({ variant: "ghost", size: "sm" })}>{label}</span>
    </button>
  );
}
