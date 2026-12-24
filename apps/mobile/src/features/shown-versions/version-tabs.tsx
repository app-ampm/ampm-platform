import { SegmentedControl, Text } from "@ampm/ui";

export interface VersionTabsProps {
  /** The newest first. */
  readonly versions: readonly { readonly id: string; readonly versionNumber: number }[];
  /** The one that is looked at. */
  readonly version: { readonly id: string; readonly versionNumber: number };
  readonly onChoose: (versionId: string) => void;
}

/**
 * One tab for each version the team made, the newest first; its number alone while there is one.
 *
 *   <VersionTabs versions={design.versions} version={version} onChoose={setChosen} />
 */
export function VersionTabs({ versions, version, onChoose }: VersionTabsProps) {
  if (versions.length === 1) {
    return <Text weight="bold">{`Version ${version.versionNumber}`}</Text>;
  }
  return (
    <SegmentedControl
      scrollable
      accessibilityLabel="Versions"
      options={versions.map(({ id, versionNumber }) => ({
        value: id,
        label: `Version ${versionNumber}`,
      }))}
      value={version.id}
      onChange={onChoose}
      testID="versions"
    />
  );
}
