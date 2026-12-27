import { useLocalSearchParams, useRouter } from "expo-router";
import type { ReactNode } from "react";

import { Row, Screen, SegmentedControl, Stack } from "@ampm/ui";

import { SettingsHeader } from "@/features/admin/settings-header";

import { KeysTab } from "./keys-tab";
import { UpdatesTab } from "./updates-tab";

const TABS = [
  { value: "updates", label: "Updates" },
  { value: "keys", label: "Keys" },
] as const;

type Tab = (typeof TABS)[number]["value"];

/** Which tab is open, in the address, so that a reload and Back keep it. */
function useTab(): readonly [Tab, (value: string) => void] {
  const router = useRouter();
  const { tab } = useLocalSearchParams<{ tab?: string }>();
  const open = TABS.find(({ value }) => value === tab)?.value ?? "updates";
  return [open, (value) => router.setParams({ tab: value === "updates" ? undefined : value })];
}

export interface DeveloperScreenProps {
  readonly tabBar?: ReactNode;
}

/**
 * The Developer page (D-436, D-437), which the Super Admin alone can open: what is live and what is new, with the buttons
 * that put it live and send it to the phones, and beside it the keys of the services AMPM works with.
 *
 *   <DeveloperScreen tabBar={<AppTabBar />} />
 */
export function DeveloperScreen({ tabBar }: DeveloperScreenProps) {
  const [tab, setTab] = useTab();
  return (
    <Screen
      width="wide"
      tabBar={tabBar}
      header={
        <SettingsHeader
          title="Developer"
          subtitle="Put new versions live, update the phone apps, and paste the keys AMPM works with"
          testID="developer-header"
        />
      }
    >
      <Stack gap={4.5}>
        <Row>
          <SegmentedControl
            accessibilityLabel="Updates or keys"
            options={TABS}
            value={tab}
            onChange={setTab}
            testID="developer-tab"
          />
        </Row>
        {tab === "keys" ? <KeysTab /> : <UpdatesTab />}
      </Stack>
    </Screen>
  );
}
