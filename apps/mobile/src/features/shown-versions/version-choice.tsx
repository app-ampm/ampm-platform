import type { ShownVersion } from "@ampm/core";

import { useReaderId } from "@/features/approvals/use-reader-id";

import { ChoiceChips } from "./choice-chips";
import { versionLabel, versionLine } from "./shown-version.format";

type AnyShown = Pick<ShownVersion, "id" | "status" | "versionNumber" | "shared" | "answer">;

export interface VersionChoiceProps {
  /** The newest first. */
  readonly versions: readonly AnyShown[];
  /** The one on the page. */
  readonly version: AnyShown;
  readonly onChoose: (versionId: string) => void;
}

/**
 * The versions they were shown, the newest first, to look back at (AApprovals' chips); nothing while there is one. What
 * happened with each is said to a screen reader, and stands on the page once it is chosen.
 *
 *   <VersionChoice versions={design.versions} version={version} onChoose={setChosen} />
 */
export function VersionChoice({ versions, version, onChoose }: VersionChoiceProps) {
  const readerId = useReaderId();
  const now = new Date();
  if (versions.length < 2) return null;
  return (
    <ChoiceChips
      label="Versions"
      options={versions.map((each, index) => ({
        value: each.id,
        label: versionLabel(each, false),
        spoken: `${versionLabel(each, index === 0)}, ${versionLine(each, readerId, now)}`,
        testID: `version-${each.id}`,
      }))}
      value={version.id}
      onChange={onChoose}
      testID="versions"
    />
  );
}
