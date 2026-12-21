import { useMemo, useState, type ReactNode } from "react";
import { View } from "react-native";
import { SafeAreaInsetsContext, useSafeAreaInsets } from "react-native-safe-area-context";

import type { DemoContactKind } from "@ampm/core";
import { Button, Text } from "@ampm/ui";

import { useWindowClass } from "@/navigation/use-window-class";

import { DemoContactSheet } from "./demo-contact-sheet";
import { useIsDemoProspect } from "./use-is-demo-prospect";

interface DemoAccountStripProps {
  /** The device's top inset: the strip takes it, so the screens below no longer need to. */
  readonly topInset: number;
  readonly onTalk: () => void;
}

/** DM-01's persistent strip: this is a demo, and AMPM is one press away on every portal screen. */
function DemoAccountStrip({ topInset, onTalk }: DemoAccountStripProps) {
  const { isWide } = useWindowClass();
  return (
    <View
      // The inset is the device's own measure, so it is a style, not a class (styling.md).
      style={{ paddingTop: topInset }}
      className="bg-surface px-4.5 md:px-0"
      testID="demo-account-strip"
    >
      <View className="on-gold my-2 flex-row items-center gap-2.5 rounded bg-surface py-2.5 pl-4 pr-2.5 md:my-0 md:justify-center md:gap-4.5 md:rounded-none md:py-1.5">
        <Text
          variant="label"
          weight={isWide ? "bold" : "extrabold"}
          tone="primary"
          className="flex-1 md:flex-none"
        >
          {isWide
            ? "This is a demo AMPM set up for you. Nothing here is booked."
            : "This is a demo AMPM set up for you"}
        </Text>
        <Button size="sm" onPress={onTalk} testID="demo-account-talk">
          Talk to us
        </Button>
      </View>
    </View>
  );
}

/**
 * Wraps the app's screens: for a signed-in demo prospect on the portal, DM-01's strip sits above every
 * screen and opens Talk to AMPM; the screens below get a top inset of zero, since the strip already
 * clears the status bar. For anyone else it renders the screens as they are.
 *
 *   <DemoAccountFrame><AppStack /></DemoAccountFrame>
 */
export function DemoAccountFrame({ children }: { readonly children: ReactNode }) {
  const isDemoProspect = useIsDemoProspect();
  const insets = useSafeAreaInsets();
  const [asking, setAsking] = useState<DemoContactKind | null>(null);
  const below = useMemo(
    () => (isDemoProspect ? { ...insets, top: 0 } : insets),
    [insets, isDemoProspect],
  );
  return (
    <View className="flex-1">
      {isDemoProspect ? (
        <DemoAccountStrip topInset={insets.top} onTalk={() => setAsking("call")} />
      ) : null}
      <SafeAreaInsetsContext.Provider value={below}>{children}</SafeAreaInsetsContext.Provider>
      {isDemoProspect ? <DemoContactSheet kind={asking} onClose={() => setAsking(null)} /> : null}
    </View>
  );
}
