import type { DesignDetail, DesignVersion } from "@ampm/core";
import { Text } from "@ampm/ui";

import { ChoiceChips } from "@/features/shown-versions/choice-chips";

import { versionWithState } from "./designs.format";

export interface VersionChipsProps {
  readonly design: Pick<DesignDetail, "versions">;
  /** The one that is looked at. */
  readonly version: DesignVersion;
  readonly onChoose: (versionId: string) => void;
}

/**
 * A chip for each version of a design, the newest first and with where it stands (ADesignTeam); the only one there is
 * has nothing to choose, and is said in words.
 *
 *   <VersionChips design={design} version={version} onChoose={setChosen} />
 */
export function VersionChips({ design: { versions }, version, onChoose }: VersionChipsProps) {
  if (versions.length === 1) {
    return (
      <Text weight="semibold" tone="primary" testID="versions">
        {versionWithState(version)}
      </Text>
    );
  }
  return (
    <ChoiceChips
      label="Versions"
      options={versions.map((each, index) => ({
        value: each.id,
        label: index === 0 ? versionWithState(each) : `Version ${each.versionNumber}`,
        spoken: versionWithState(each),
      }))}
      value={version.id}
      onChange={onChoose}
      isLine
      testID="versions"
    />
  );
}
