import type { ShownVersion } from "@ampm/core";
import { Text } from "@ampm/ui";

import { useReaderId } from "@/features/approvals/use-reader-id";

import { versionLine } from "./shown-version.format";

export interface TheirAnswerProps {
  readonly version: Pick<ShownVersion, "status" | "versionNumber" | "shared" | "answer">;
}

/**
 * What the family said of a version, in the words of whoever answered; nothing while they have not.
 *
 *   <TheirAnswer version={version} />
 */
export function TheirAnswer({ version }: TheirAnswerProps) {
  const line = versionLine(version, useReaderId(), new Date());
  if (!version.answer) return null;
  const { comment } = version.answer;
  return (
    <Text className="text-md" testID="version-answer">
      {comment ? `${line}: “${comment}”` : `${line}.`}
    </Text>
  );
}
