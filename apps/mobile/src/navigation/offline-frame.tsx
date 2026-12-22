import { usePathname } from "expo-router";
import type { ReactNode } from "react";
import { View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useIsOnline } from "@ampm/api-client";
import { OfflineBanner } from "@ampm/ui";

import { TopStripFrame } from "./top-strip-frame";

/** Keeps its notes on the phone and has a banner of its own, which says how many wait to be sent. */
const OWN_BANNER = "/field-notes";

/** One line, what is safe in it: a pill in the gutter on a phone, a thin bar across a wider window. */
function OfflineStrip() {
  const insets = useSafeAreaInsets();
  return (
    // The inset is the device's own measure, so it is a style, not a class (styling.md).
    <View style={{ paddingTop: insets.top }} className="bg-surface" testID="offline-strip">
      <View className="on-paper px-4.5 pt-2 md:bg-surface md:px-0 md:pt-0">
        <OfflineBanner
          title="No signal. What’s open stays open."
          description=""
          className="self-stretch md:self-center md:py-2"
        />
      </View>
    </View>
  );
}

/**
 * Wraps the app and its toasts: while AMPM can't be reached, a paper strip above every screen says so, and
 * that what is open is safe. It goes by itself once AMPM answers, and the pages on screen read again.
 *
 *   <OfflineFrame><ToastProvider>…</ToastProvider></OfflineFrame>
 */
export function OfflineFrame({ children }: { readonly children: ReactNode }) {
  const isOnline = useIsOnline();
  const path = usePathname();
  const isShown = !isOnline && path !== OWN_BANNER;
  return <TopStripFrame strip={isShown ? <OfflineStrip /> : null}>{children}</TopStripFrame>;
}
