import { cn } from "@ampm/ui/styles";

export interface ProgressStepsProps {
  readonly steps: number;
  /** How many of them are done, the one on screen included. */
  readonly done: number;
  /** What it says to a screen reader: "Step 2 of 6". */
  readonly label: string;
  readonly className?: string | undefined;
}

/**
 * Progress you can count: a bar in as many parts as there are steps, the done ones in gold.
 *
 *   <ProgressSteps steps={6} done={2} label="Step 2 of 6" className="max-w-64" />
 */
export function ProgressSteps({ steps, done, label, className }: ProgressStepsProps) {
  return (
    <div role="img" aria-label={label} className={cn("flex w-full gap-1.5", className)}>
      {Array.from({ length: steps }, (_, index) => (
        <span
          key={index}
          className={cn("h-1 flex-1 rounded-full", index < done ? "bg-brand" : "bg-track")}
        />
      ))}
    </div>
  );
}
