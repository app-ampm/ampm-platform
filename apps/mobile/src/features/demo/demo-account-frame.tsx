import { useState, type ReactNode } from "react";
import { View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import type { DemoContactKind } from "@ampm/core";
import { Button, Text } from "@ampm/ui";

import { DemoContactSheet } from "@/areas/demo";
import { TopStripFrame } from "@/navigation/top-strip-frame";

import { useIsDemoProspect } from "./use-is-demo-prospect";

/** DM-01's persistent strip (ADemo): this is a demo, and AMPM is one press away on every portal screen. */
function DemoAccountStrip({ onTalk }: { readonly onTalk: () => void }) {
  const insets = useSafeAreaInsets();
  return (
    <View
      // The inset is the device's own measure, so it is a style, not a class (styling.md).
      style={{ paddingTop: insets.top }}
      className="bg-highlight"
      role="region"
      aria-label="About this demo"
      testID="demo-account-strip"
    >
      <View className="flex-row items-center justify-between gap-4 px-5 py-2 md:px-8 lg:px-10">
        <Text tone="primary" className="flex-1 text-sm">
          <Text tone="primary" weight="bold" className="text-sm">
            This is a demo.
          </Text>
          {" Nothing here is booked."}
        </Text>
        <Button variant="link" onPress={onTalk} testID="demo-account-talk">
          Talk to AMPM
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
