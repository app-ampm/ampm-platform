import type { ShownVersion } from "@ampm/core";
import { Text } from "@ampm/ui";

import { Panel } from "@/components/panel";
import { useReaderId } from "@/features/approvals/use-reader-id";

import { versionLabel, versionLine } from "./shown-version.format";
import { TheirAnswer } from "./their-answer";

export interface SaidPanelProps {
  readonly version: Pick<ShownVersion, "status" | "versionNumber" | "shared" | "answer">;
}

/**
 * What became of a version that asks for nothing now: who answered it and what they said, or that it was replaced.
 *
 *   <SaidPanel version={version} />
 */
export function SaidPanel({ version }: SaidPanelProps) {
  const readerId = useReaderId();
  return (
    <Panel title={versionLabel(version, false)}>
      {version.answer ? (
        <TheirAnswer version={version} />
      ) : (
        <Text className="text-md">{`${versionLine(version, readerId, new Date())}.`}</Text>
      )}
    </Panel>
  );
}
