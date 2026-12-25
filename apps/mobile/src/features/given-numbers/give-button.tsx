import type { FunctionGivenNumbers } from "@ampm/core";
import { Button } from "@ampm/ui";

export interface GiveButtonProps {
  readonly fn: Pick<FunctionGivenNumbers, "name" | "isOff" | "given">;
  readonly onPress: () => void;
}

/**
 * Opens the form for a function's numbers. Nothing once it is off and they know.
 *
 *   <GiveButton fn={sangeet} onPress={() => setAsked(sangeet)} />
 */
export function GiveButton({ fn: { name, isOff, given }, onPress }: GiveButtonProps) {
  const [last] = given;
  if (isOff && last?.plates.guests === 0) return null;
  const words = isOff ? "Tell them" : last ? "Give new numbers" : "Give the numbers";
  return (
    <Button
      variant="secondary"
      size="sm"
      onPress={onPress}
      accessibilityLabel={`${words}: ${name}`}
      testID="give-numbers"
    >
      {words}
    </Button>
  );
}
