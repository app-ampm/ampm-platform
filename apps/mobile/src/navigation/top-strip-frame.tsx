import { useMemo, useState, type ReactNode } from "react";
import { View, type LayoutChangeEvent } from "react-native";
import { SafeAreaInsetsContext, useSafeAreaInsets } from "react-native-safe-area-context";

export interface TopStripFrameProps {
  /**
   * The strip above every screen, which clears the phone's status bar itself and has a background of its
   * own; null while there is none.
   */
  readonly strip: ReactNode;
  /** The strip's height until it is measured, so the first paint already keeps clear of it. */
  readonly room?: number | undefined;
  /** Begins where the menu at the window's left ends, instead of lying under it. */
  readonly isBesideMenu?: boolean | undefined;
  readonly testID?: string | undefined;
  readonly children: ReactNode;
}

/**
 * The app's screens under a strip that has something to say about all of them. It lies over them, as the
 * navigation does, and they keep clear of it by their top inset. So a screen begins at the window's top
 * whether there is a strip or not, which is where a phone measures from when it makes room for the
 * keyboard, and it stays as it is, with what was typed in it, as the strip comes and goes.
 *
 *   <TopStripFrame strip={isDemo ? <DemoAccountStrip /> : null}>
 *     <AppStack />
 *   </TopStripFrame>
 */
export function TopStripFrame({
  strip,
  room = 0,
  isBesideMenu = false,
  testID = "top-strip",
  children,
}: TopStripFrameProps) {
  const insets = useSafeAreaInsets();
  const [height, setHeight] = useState(0);
  const hasStrip = strip !== null;
  const top = hasStrip ? Math.max(height || room, insets.top) : insets.top;
  const below = useMemo(() => ({ ...insets, top }), [insets, top]);
  const onLayout = (event: LayoutChangeEvent) => setHeight(event.nativeEvent.layout.height);
  return (
    <View className="flex-1">
      {hasStrip ? (
        // Absolute: over the screens, and before them, so it is read and reached first.
        <View
          className="absolute inset-x-0 top-0 z-sticky"
          style={isBesideMenu ? { left: insets.left } : undefined}
          onLayout={onLayout}
          testID={testID}
        >
          {strip}
        </View>
      ) : null}
      <SafeAreaInsetsContext.Provider value={below}>{children}</SafeAreaInsetsContext.Provider>
    </View>
  );
}
