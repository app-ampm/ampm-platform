import { View } from "react-native";

import { useGround } from "../../theme/ground";
import { Artwork } from "../artwork";

export interface RatingFlowerProps {
  readonly isGiven: boolean;
  /** What it lies on: a flower that isn't given is dim in that card's own shade. A light page is paper to it. */
  readonly on: "night" | "paper";
}

/** One marigold of a rating, as wide as what holds it. */
export function RatingFlower({ isGiven, on }: RatingFlowerProps) {
  const dim = useGround() === "day" || on === "paper" ? "marigold-dim-light" : "marigold-dim";
  return (
    <View className="aspect-square w-full">
      <Artwork name={isGiven ? "marigold" : dim} fit="contain" className="h-full w-full" />
    </View>
  );
}
