import { Stepper, Text, type StepperStep } from "@ampm/ui";

export interface ProgressStepsProps {
  readonly steps: readonly StepperStep[];
  /** What creates the first one, said while there is none. */
  readonly empty: string;
  readonly testID: string;
}

/** A section's records down a line, each marked done, under way or still to come. */
export function ProgressSteps({ steps, empty, testID }: ProgressStepsProps) {
  if (steps.length === 0) return <Text tone="muted">{empty}</Text>;
  return <Stepper orientation="vertical" current={-1} steps={steps} testID={testID} />;
}
