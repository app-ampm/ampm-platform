import type { FunctionGivenNumbers } from "@ampm/core";
import { Button } from "@ampm/ui";

export interface GiveButtonProps {
  readonly fn: Pick<FunctionGivenNumbers, "name" | "isOff" | "given">;
  readonly onPress: () => void;
  /** `link` at the end of a table's row. */
  readonly look?: "link" | undefined;
}

/**
 * Opens the form for a function's numbers. Nothing once it is off and they know.
 *
 *   <GiveButton fn={sangeet} onPress={() => setAsked(sangeet)} />
 */
export function GiveButton({ fn, onPress, look }: GiveButtonProps) {
  const { name, isOff, given } = fn;
  const [last] = given;
  if (isOff && last?.plates.guests === 0) return null;
  const words = isOff ? "Tell them" : last ? "Give new numbers" : "Give the numbers";
  return (
    <Button
      variant={look ?? "secondary"}
      className="self-start"
      size="sm"
      onPress={onPress}
      accessibilityLabel={`${words}: ${name}`}
      testID="give-numbers"
    >
      {words}
    </Button>
  );
}
