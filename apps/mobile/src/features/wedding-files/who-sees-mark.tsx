import type { WeddingFile } from "@ampm/core";

import { StatusMark } from "@/components/status-mark";
import { InternalHint } from "@/features/hotels-admin/internal-hint";

import { whoSees } from "./wedding-files.format";

export interface WhoSeesMarkProps {
  readonly file: Pick<WeddingFile, "familyVersion" | "versionNumber">;
  readonly testID?: string | undefined;
}

/**
 * Who sees a file (AFilesTeam): the family behind a tick, the team's own behind its lock, and in gold an older version
 * the family still opens.
 *
 *   <WhoSeesMark file={file} />
 */
export function WhoSeesMark({ file, testID }: WhoSeesMarkProps) {
  const { label, isOurs, isOlder } = whoSees(file);
  if (isOurs) return <InternalHint text={label} testID={testID} />;
  return <StatusMark label={label} tone={isOlder ? "danger" : "success"} testID={testID} />;
}
