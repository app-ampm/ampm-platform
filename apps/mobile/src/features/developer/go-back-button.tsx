import { updateRefusal, type UpdatesBoard, type VersionInfo } from "@ampm/core";
import { Button, ConfirmSheet } from "@ampm/ui";

import { CodeAgainField } from "@/components/code-field";
import { versionLine } from "./updates.words";
import { useStartJob } from "./use-start-job";

export interface GoBackButtonProps {
  readonly board: UpdatesBoard;
  readonly previous: VersionInfo;
}

function databaseWords({ report }: UpdatesBoard): string {
  const count = report?.databaseChanges.sincePrevious;
  if (count === 0) return "The newer version didn’t change the database.";
  return "The newer version changed the database, and going back doesn’t undo that. Read its note in the release notes first.";
}

/** Back to the version before, also while a wedding is on: beside that version in the history, and only after a yes. */
export function GoBackButton({ board, previous }: GoBackButtonProps) {
  const job = useStartJob(board.asksForCode);
  return (
    <>
      <Button
        variant="secondary"
        size="sm"
        icon="undo"
        disabled={updateRefusal("roll_back", board) !== null}
        onPress={job.ask}
        accessibilityLabel={`Go back to “${previous.subject}”`}
        testID="developer-roll-back"
      >
        Go back
      </Button>
      <ConfirmSheet
        open={job.isOpen}
        onClose={job.close}
        title="Go back to the version before?"
        description={`The server and the portal go back to “${previous.subject}” (${versionLine(previous)}). The website stays as it is. Nothing anyone entered is lost. ${databaseWords(board)}`}
        confirmLabel="Go back"
        destructive
        loading={job.isStarting}
        onConfirm={() => job.start({ kind: "roll_back" })}
        testID="developer-roll-back-sheet"
      >
        <CodeAgainField again={job.again} />
      </ConfirmSheet>
    </>
  );
}
