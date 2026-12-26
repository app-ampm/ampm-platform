import { useIsFocused, useNavigation, useRouter } from "expo-router";
import type { ReactNode } from "react";

import { SheetPageContext } from "@ampm/ui";

export interface PageSheetsProps {
  /** The key of the page's route in the stack. */
  readonly routeKey: string;
  readonly children: ReactNode;
}

/**
 * Ties the sheets of a page of the stack to it. A sheet is a window over the whole app, so one left open
 * would cover the page that a link or a notification opens. Told that its page isn't in front any more,
 * it closes, or asks about what was typed in it; whoever stays with that is taken back to the page.
 *
 *   <Stack screenLayout={({ route, children }) => <PageSheets routeKey={route.key}>{children}</PageSheets>} />
 */
export function PageSheets({ routeKey, children }: PageSheetsProps) {
  const router = useRouter();
  const navigation = useNavigation();
  const isInFront = useIsFocused();
  const onReturn = (): void => {
    const stack = navigation.getState();
    const own = stack?.routes.findIndex(({ key }) => key === routeKey) ?? -1;
    if (stack && own >= 0 && stack.index > own) router.dismiss(stack.index - own);
  };
  return <SheetPageContext value={{ isInFront, onReturn }}>{children}</SheetPageContext>;
}
