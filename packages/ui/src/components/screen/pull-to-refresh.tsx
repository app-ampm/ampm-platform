import { createContext, use, useState, type ReactElement } from "react";
import { RefreshControl, type RefreshControlProps } from "react-native";

import { colors, surfaceScopes } from "@ampm/tokens";

import { useGround } from "../../theme/ground";

/**
 * Reads the open pages again, and ends once they have been answered. The app gives it round the pages of a phone that
 * read anything; a browser has a reload of its own.
 */
export const PageRefreshContext = createContext<(() => Promise<void>) | null>(null);

/**
 * What a page that is pulled down shows while it is read again; nothing where the app gives no way to (D-464).
 *
 * @param offset how far below the page's top it turns, on a page that runs under the phone's clock.
 */
export function usePullToRefresh(offset: number): ReactElement<RefreshControlProps> | undefined {
  const readAgain = use(PageRefreshContext);
  const ground = surfaceScopes[`on-${useGround()}`];
  const line = ground.accent ?? colors.accent.dark;
  const [isReading, setIsReading] = useState(false);
  if (!readAgain) return undefined;
  const onRefresh = (): void => {
    setIsReading(true);
    void readAgain().finally(() => setIsReading(false));
  };
  return (
    <RefreshControl
      refreshing={isReading}
      onRefresh={onRefresh}
      // Drawn by the phone, which takes colours and not classes: on iOS the wheel, on Android its line and its disc.
      tintColor={line}
      colors={[line]}
      progressBackgroundColor={ground["surface-elevated"] ?? colors["surface-elevated"].dark}
      progressViewOffset={offset}
    />
  );
}
