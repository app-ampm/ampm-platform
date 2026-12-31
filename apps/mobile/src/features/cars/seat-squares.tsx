import { View } from "react-native";

import { cn } from "@ampm/ui";

/** More than so many, and each is only half as wide. */
const WIDE_SEATS = 10;

export interface SeatSquaresProps {
  readonly taken: number;
  readonly seats: number;
}

/**
 * The seats of a car as small squares, those that are taken in gold (ATravel). The words beside them say the same, so a
 * screen reader passes over them.
 *
 *   <SeatSquares taken={4} seats={6} />
 */
export function SeatSquares({ taken, seats }: SeatSquaresProps) {
  const isMany = seats > WIDE_SEATS;
  return (
    <View
      className={cn("flex-row flex-wrap", isMany ? "gap-0.5" : "gap-1.25")}
      aria-hidden
      importantForAccessibility="no-hide-descendants"
    >
      {Array.from({ length: seats }, (_unused, at) => (
        <View
          key={at}
          className={cn(
            "h-4.5 rounded-sm border",
            isMany ? "min-w-1.5 max-w-2.5 flex-1" : "w-4.5",
            at < taken ? "border-brand bg-brand" : "border-field-edge",
          )}
        />
      ))}
    </View>
  );
}
