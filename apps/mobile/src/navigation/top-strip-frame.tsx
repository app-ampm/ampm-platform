import { useMemo, type ReactNode } from "react";
import { View } from "react-native";
import { SafeAreaInsetsContext, useSafeAreaInsets } from "react-native-safe-area-context";

export interface TopStripFrameProps {
  /** The strip above every screen, which clears the phone's status bar itself; null while there is none. */
  readonly strip: ReactNode;
  readonly children: ReactNode;
}

/**
 * The app's screens under a strip that has something to say about all of them. While it shows, the screens
 * get a top inset of zero, since the strip has cleared the status bar; they stay as they are, with what was
 * typed in them, as it comes and goes.
 *
 *   <TopStripFrame strip={isDemo ? <DemoAccountStrip /> : null}>
 *     <AppStack />
 *   </TopStripFrame>
 */
export function TopStripFrame({ strip, children }: TopStripFrameProps) {
  const insets = useSafeAreaInsets();
  const hasStrip = strip !== null;
  const below = useMemo(() => (hasStrip ? { ...insets, top: 0 } : insets), [insets, hasStrip]);
  return (
    <View className="flex-1">
      {strip}
      {/* The screens' own box, so what floats over them (a toast) starts under the strip, not on it. */}
      <View className="flex-1">
        <SafeAreaInsetsContext.Provider value={below}>{children}</SafeAreaInsetsContext.Provider>
      </View>
    </View>
  );
}
