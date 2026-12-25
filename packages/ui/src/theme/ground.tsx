import { createContext, useContext, type ReactNode } from "react";
import { View } from "react-native";

import { cn } from "../lib/cn";
import type { Ground } from "./ground.types";

/** The class that gives everything inside the ground's own colours. */
export const groundScope = { night: "on-night", day: "on-day" } as const satisfies Record<
  Ground,
  string
>;

const GroundContext = createContext<Ground>("night");

export interface GroundProviderProps {
  readonly ground: Ground;
  readonly children?: ReactNode;
}

/** Names the ground and draws nothing: for what lies over the pages. */
export function GroundProvider({ ground, children }: GroundProviderProps) {
  return <GroundContext.Provider value={ground}>{children}</GroundContext.Provider>;
}

/**
 * The ground of the page around. Colours follow it by themselves: only a part that sets a card of the page's own,
 * or draws for one ground, asks.
 *
 *   <View className={cn(groundScope[useGround()], "rounded bg-surface-elevated")}>…</View>
 */
export function useGround(): Ground {
  return useContext(GroundContext);
}

/**
 * The ground under a page, or under all of them; changing it keeps what is inside. Night is the canvas the app draws
 * already, so there it adds no colour.
 *
 *   <PageGround ground={isTeams ? "day" : "night"}><Stack /></PageGround>
 */
export function PageGround({ ground, children }: GroundProviderProps) {
  return (
    <GroundProvider ground={ground}>
      <View
        className={cn("scope-ready flex-1", ground === "day" && [groundScope.day, "bg-surface"])}
      >
        {children}
      </View>
    </GroundProvider>
  );
}
