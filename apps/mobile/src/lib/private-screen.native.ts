import {
  allowScreenCaptureAsync,
  disableAppSwitcherProtectionAsync,
  enableAppSwitcherProtectionAsync,
  preventScreenCaptureAsync,
} from "expo-screen-capture";
import { useEffect } from "react";
import { Platform } from "react-native";

const KEY = "private-screen";
/** Nothing of a page can be made out behind it. */
const FULL_BLUR = 1;

/** Best effort: the page is still shown to whoever may see it on a phone that can't do one of these. */
const quietly = (...asked: readonly Promise<void>[]): void => void Promise.allSettled(asked);

/** Android hides the page in the list of open apps by itself once it can't be captured; an iPhone is told. */
const isIphone = Platform.OS === "ios";

/**
 * For as long as the component is on the screen, the phone takes no picture or film of it, and shows it blurred in the
 * list of open apps.
 *
 *   usePrivateScreen();
 */
export function usePrivateScreen(): void {
  useEffect(() => {
    quietly(preventScreenCaptureAsync(KEY));
    if (isIphone) quietly(enableAppSwitcherProtectionAsync(FULL_BLUR));
    return () => {
      quietly(allowScreenCaptureAsync(KEY));
      if (isIphone) quietly(disableAppSwitcherProtectionAsync());
    };
  }, []);
}
