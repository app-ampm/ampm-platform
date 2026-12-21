import { useMemo, useState, type ReactNode } from "react";
import { View } from "react-native";
import { SafeAreaInsetsContext, useSafeAreaInsets } from "react-native-safe-area-context";

import type { DemoContactKind } from "@ampm/core";
import { Button, Icon, Row, Text } from "@ampm/ui";

import { DemoContactSheet } from "./demo-contact-sheet";
import { useIsDemoProspect } from "./use-is-demo-prospect";

interface DemoAccountStripProps {
  /** The device's top inset: the strip takes it, so the screens below no longer need to. */
  readonly topInset: number;
  readonly onTalk: () => void;
}

/** DM-01's persistent strip: a demo account, and Talk to AMPM one press away on every portal screen. */
function DemoAccountStrip({ topInset, onTalk }: DemoAccountStripProps) {
  return (
    <View
      // The inset is the device's own measure, so it is a style, not a class (styling.md).
      style={{ paddingTop: topInset }}
      className="border-b border-highlight/30 bg-highlight/16 px-4"
      testID="demo-account-strip"
    >
      <Row gap={3} justify="center" className="py-1">
        <Icon name="sparkles" tone="highlight" size="sm" />
        <Text variant="label" tone="primary" className="shrink">
          Demo account: a few of our hotels, indicative prices
        </Text>
        <Button variant="ghost" size="sm" onPress={onTalk} testID="demo-account-talk">
          Talk to AMPM
        </Button>
      </Row>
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
