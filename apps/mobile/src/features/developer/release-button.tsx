import { updateRefusal, type UpdatesBoard, type VersionInfo } from "@ampm/core";
import { Button, ConfirmSheet, Row, Stack, Text } from "@ampm/ui";

import { CodeAgainField } from "@/components/code-field";
import { wasTakenOff } from "./knowledge";
import { REFUSAL_WORDS } from "./updates.words";
import { useStartJob } from "./use-start-job";

export interface ReleaseButtonProps {
  readonly board: UpdatesBoard;
  readonly latest: VersionInfo;
}

/** Why the newest version can't go live now. */
function Reason({ board }: Pick<ReleaseButtonProps, "board">) {
  const refusal = updateRefusal("release", board);
  const words = refusal ? REFUSAL_WORDS[refusal] : null;
  if (!words) return null;
  const wedding = refusal === "wedding_live" ? board.report?.weddingLive : null;
  return (
    <Text tone="muted" testID="developer-reason">
      {wedding ? `${words} It is ${wedding}.` : words}
    </Text>
  );
}

/** What comes with it that going back doesn't undo. */
function databaseWords({ report }: UpdatesBoard): string {
  const count = report?.databaseChanges.coming ?? 0;
  if (count === 0) return "";
  return ` It changes the database in ${count === 1 ? "one place" : `${count} places`}; a copy is made first.`;
}

/** What was live before and was taken off again is not put back by mistake. */
const takenOffWords = ({ report }: UpdatesBoard): string =>
  report && wasTakenOff(report) ? "You went back from this version once already. " : "";

/** Puts the newest version live, once somebody has said yes to what that means. */
export function ReleaseButton({ board, latest }: ReleaseButtonProps) {
  const job = useStartJob(board.asksForCode);
  return (
    <Stack gap={3}>
      <Reason board={board} />
      <Row>
        <Button
          icon="upload"
          disabled={updateRefusal("release", board) !== null}
          onPress={job.ask}
          testID="developer-release"
        >
          Put the newest version live
        </Button>
      </Row>
      <ConfirmSheet
        open={job.isOpen}
        onClose={job.close}
        title="Put the newest version live?"
        description={`${takenOffWords(board)}Everyone gets it: the website, the portal and the server. The portal may not answer for a minute while the server starts again.${databaseWords(board)} If the new version doesn’t start, the one before comes back by itself.`}
        confirmLabel="Put it live"
        loading={job.isStarting}
        onConfirm={() => job.start({ kind: "release", commit: latest.commit })}
        testID="developer-release-sheet"
      >
        <CodeAgainField again={job.again} />
      </ConfirmSheet>
    </Stack>
  );
}
