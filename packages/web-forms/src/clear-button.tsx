import { buttonLabelStyles, buttonStyles } from "@ampm/ui/styles";

export interface ClearButtonProps {
  readonly label: string;
  /** The question's own id, so the button says what it clears. */
  readonly legendId: string;
  /** Takes the answer back; focus belongs on the first choice then, so a keyboard can choose again. */
  readonly onClear: () => void;
}

/**
 * Takes a one-of choice back to no answer, which its radios alone cannot do: quiet underlined words beside the pills.
 *
 *   <ClearButton label="We don’t know yet" legendId="arrival-legend" onClear={clear} />
 */
export function ClearButton({ label, legendId, onClear }: ClearButtonProps) {
  return (
    <button
      type="button"
      onClick={onClear}
      aria-describedby={legendId}
      className={buttonStyles({ variant: "link", size: "sm" })}
    >
      <span className={buttonLabelStyles({ variant: "link", size: "sm" })}>{label}</span>
    </button>
  );
}
