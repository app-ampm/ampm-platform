import { useState, type ReactNode } from "react";
import { View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import type { DemoContactKind } from "@ampm/core";
import { Button, Text } from "@ampm/ui";

import { TopStripFrame } from "@/navigation/top-strip-frame";
import { useWindowClass } from "@/navigation/use-window-class";

import { DemoContactSheet } from "./demo-contact-sheet";
import { useIsDemoProspect } from "./use-is-demo-prospect";

/** DM-01's persistent strip: this is a demo, and AMPM is one press away on every portal screen. */
function DemoAccountStrip({ onTalk }: { readonly onTalk: () => void }) {
  const { isWide } = useWindowClass();
  const insets = useSafeAreaInsets();
  return (
    <View
      // The inset is the device's own measure, so it is a style, not a class (styling.md).
      style={{ paddingTop: insets.top }}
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
 * screen and opens Talk to AMPM. For anyone else it renders the screens as they are.
 *
 *   <DemoAccountFrame><AppStack /></DemoAccountFrame>
 */
export function DemoAccountFrame({ children }: { readonly children: ReactNode }) {
  const isDemoProspect = useIsDemoProspect();
  const [asking, setAsking] = useState<DemoContactKind | null>(null);
  const strip = isDemoProspect ? <DemoAccountStrip onTalk={() => setAsking("call")} /> : null;
  return (
    <TopStripFrame strip={strip}>
      {children}
      {isDemoProspect ? <DemoContactSheet kind={asking} onClose={() => setAsking(null)} /> : null}
    </TopStripFrame>
  );
}
