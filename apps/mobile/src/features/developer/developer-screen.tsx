import type { ReactNode } from "react";

import { Row, Screen, SegmentedControl, Stack } from "@ampm/ui";

import { SettingsHeader } from "@/features/admin/settings-header";

import { KeysTab } from "./keys-tab";
import { UpdatesTab } from "./updates-tab";
import { useDeveloperPlace } from "./use-developer-place";

const TABS = [
  { value: "updates", label: "Updates" },
  { value: "keys", label: "Keys" },
] as const;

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
  const { tab, openTab } = useDeveloperPlace();
  return (
    <Screen
      width="wide"
      tabBar={tabBar}
      header={
        <SettingsHeader
          title="Developer"
          subtitle="What is live, what is new, and what needs you. Looking changes nothing: every button asks first"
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
            onChange={openTab}
            testID="developer-tab"
          />
        </Row>
        {tab === "keys" ? <KeysTab /> : <UpdatesTab />}
      </Stack>
    </Screen>
  );
}
