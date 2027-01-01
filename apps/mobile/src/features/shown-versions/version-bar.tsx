import { View } from "react-native";

import type { ShownVersion } from "@ampm/core";
import { Text } from "@ampm/ui";

import { EARLIER, isNewest, standingChip, versionLabel } from "./shown-version.format";
import { StatusMark } from "@/components/status-mark";
import type { ShownRecord } from "./use-asked";
import type { Chip } from "./version.format";
import { VersionChoice } from "./version-choice";

type AnyShown = Pick<ShownVersion, "id" | "status" | "versionNumber" | "shared" | "answer">;

export interface VersionBarProps {
  readonly record: Omit<ShownRecord, "versions"> & { readonly versions: readonly AnyShown[] };
  /** The one on the page. */
  readonly version: AnyShown;
  readonly onChoose: (versionId: string) => void;
  /** Said in place of where it stands: that its function is off. */
  readonly instead?: Chip | undefined;
  /** Begins the test id: `design` for `design-standing`. */
  readonly testID: string;
}

/**
 * Which version is on the page, with the others to look back at, and where it stands: the day to answer by while it waits
 * for them (AApprovals).
 *
 *   <VersionBar record={design} version={version} onChoose={onChoose} testID="design" />
 */
export function VersionBar({ record, version, onChoose, instead, testID }: VersionBarProps) {
  const { standing, versions, approval } = record;
  const placed = { standing, version, answerBy: approval?.answerBy };
  const chip = isNewest(record, version) ? standingChip(placed, new Date()) : EARLIER;
  return (
    <View className="flex-row flex-wrap items-center justify-between gap-x-6 gap-y-3">
      {versions.length > 1 ? (
        <VersionChoice {...{ versions, version, onChoose }} />
      ) : (
        <Text className="text-md">{versionLabel(version, false)}</Text>
      )}
      <StatusMark {...(instead ?? chip)} testID={`${testID}-standing`} />
    </View>
  );
}
