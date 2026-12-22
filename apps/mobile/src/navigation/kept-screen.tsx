import { createContext, useState, type ReactNode } from "react";
import { useNavigationState } from "expo-router/react-navigation";

/** How many screens under the one that shows stay as they were left. */
const SCREENS_BENEATH = 4;

/** Keeps the screen it is called from drawn, however deep it comes to lie; null outside a browser. */
export const StayDrawnContext = createContext<((isNeeded: boolean) => void) | null>(null);

export interface KeptScreenProps {
  /** The key of the screen's route in the stack. */
  readonly routeKey: string;
  readonly children: ReactNode;
}

/**
 * A screen of the browser's stack. The few right under the page that shows stay as they were left, so
 * Back brings one up at once with its search and its place in the list. One that lies deeper is let go,
 * and drawn again when Back reaches it: a day of moving around piles up addresses, never pages. A
 * screen with unsaved words on it stays drawn at any depth (`StayDrawnContext`).
 *
 *   <Stack screenLayout={({ route, children }) => <KeptScreen routeKey={route.key}>{children}</KeptScreen>} />
 */
export function KeptScreen({ routeKey, children }: KeptScreenProps) {
  const [isNeeded, setIsNeeded] = useState(false);
  const isNear = useNavigationState((state) => {
    const place = state.routes.findIndex((route) => route.key === routeKey);
    return state.index - place <= SCREENS_BENEATH;
  });
  return (
    <StayDrawnContext value={setIsNeeded}>{isNear || isNeeded ? children : null}</StayDrawnContext>
  );
}
