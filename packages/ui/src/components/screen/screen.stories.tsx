import type { ReactNode } from "react";
import { View } from "react-native";
import { SafeAreaInsetsContext } from "react-native-safe-area-context";

import { defineStories } from "../../stories/define";
import { Avatar } from "../avatar";
import { Button } from "../button";
import { Card } from "../card";
import { GlassPanel } from "../glass-panel";
import { Row, Stack } from "../layout";
import { ScreenHeader } from "../screen-header";
import { Stat } from "../stat";
import { TabBar, type TabBarItem } from "../tab-bar";
import { Text } from "../text";
import { Screen } from "./screen";
import { SAMPLE_AMOUNTS } from "../../stories/fixtures/sample-amounts";

const noop = () => undefined;

// A story frame is not a device: no notch, no home indicator.
const NO_INSETS = { top: 0, right: 0, bottom: 0, left: 0 };

function Frame({ children }: { readonly children: ReactNode }) {
  return (
    <SafeAreaInsetsContext.Provider value={NO_INSETS}>
      <View className="h-96 overflow-hidden rounded-2xl border border-primary/16">{children}</View>
    </SafeAreaInsetsContext.Provider>
  );
}

const TABS: readonly TabBarItem[] = [
  { key: "home", label: "Home", icon: "home" },
  { key: "hotels", label: "Hotels", icon: "hotel" },
  { key: "wedding", label: "Wedding", icon: "heart", locked: true },
  { key: "approvals", label: "Approvals", icon: "stamp", locked: true },
  { key: "more", label: "More", icon: "menu" },
];

function Panel({ title, detail }: { readonly title: string; readonly detail: string }) {
  return (
    <GlassPanel className="gap-1 p-4">
      <Text variant="label">{title}</Text>
      <Text variant="bodySmall">{detail}</Text>
    </GlassPanel>
  );
}

function SubscriberHome() {
  return (
    <Frame>
      <Screen
        header={
          <ScreenHeader
            eyebrow="Hello, Ananya"
            title="Find your venue"
            trailing={<Avatar name="Ananya Sharma" tone="highlight" />}
          />
        }
        tabBar={<TabBar items={TABS} activeKey="home" onSelect={noop} />}
      >
        <GlassPanel recipe="peacock" className="p-5">
          <Stat
            label="Hotel discovery"
            value={18}
            caption="days left · until 5 Dec"
            detailTone="body"
          />
        </GlassPanel>
        <Panel title="My selection" detail="Raj Niwas Palace · Udaipur" />
        <Panel title="Planning the whole wedding?" detail="Wedding and Approvals open later." />
      </Screen>
    </Frame>
  );
}

function PriceBar() {
  return (
    <Row justify="between" gap={3}>
      <Stack gap={0}>
        <Text variant="data">{SAMPLE_AMOUNTS.roomRange}</Text>
        <Text variant="caption">per room / night</Text>
      </Stack>
      <Button>Check availability</Button>
    </Row>
  );
}

function HotelPage() {
  return (
    <Frame>
      <Screen
        header={
          <ScreenHeader onBack={noop} eyebrow="Udaipur · Lake Pichola" title="Raj Niwas Palace" />
        }
        footer={<PriceBar />}
      >
        <Panel title="Rates" detail="Verified on 2 Nov 2026 by AMPM" />
        <Panel title="Package range" detail={SAMPLE_AMOUNTS.packageRange} />
        <Panel title="Venues" detail="Four, from 120 to 420 guests" />
      </Screen>
    </Frame>
  );
}

export const stories = defineStories({
  title: "Screen",
  stories: [
    {
      name: "Phone home with the tab bar",
      description: "Header in the gutter, cards 16 apart, room kept for the tab bar.",
      render: () => <SubscriberHome />,
    },
    {
      name: "Back and a sticky price bar",
      render: () => <HotelPage />,
    },
    {
      name: "A cream footer under a paper page",
      description:
        "For a page whose words stand on paper: the price stays in reach on the same card.",
      render: () => (
        <Frame>
          <Screen footerTone="cream" footer={<PriceBar />}>
            <Card tone="paper">
              <Text variant="heading">Raj Niwas Palace</Text>
              <Text tone="muted">Udaipur, Rajasthan</Text>
            </Card>
          </Screen>
        </Frame>
      ),
    },
    {
      name: "Not scrolling, centred (a confirmation)",
      render: () => (
        <Frame>
          <Screen scroll={false} contentClassName="justify-center">
            <ScreenHeader title="Request" emphasis="received." subtitle="AMPM will call you." />
          </Screen>
        </Frame>
      ),
    },
    {
      name: "Reading column on a desktop (width content)",
      render: () => (
        <Frame>
          <Screen width="content" header={<ScreenHeader title="Settings" />}>
            <Panel title="Notifications" detail="Email and WhatsApp" />
          </Screen>
        </Frame>
      ),
    },
  ],
});
