import type { ProviderKeys, UpdatesBoard } from "@ampm/core";
import { Button, Row, Skeleton, StatusChip } from "@ampm/ui";

import { FactRows, type FactRow } from "@/components/fact-rows";

import { KEY_SETS, keySetStatus } from "./keys.words";
import { isGitHubHeard, type Known } from "./knowledge";
import { SystemPanel } from "./system-panel";
import { whenIn } from "./updates.words";

/** The program on the server that does what is asked for here. */
function helperRow({ isHelperHere, helperSeenAt }: UpdatesBoard, now: Date): FactRow {
  return {
    ...{ key: "helper", label: "AMPM’s server", value: "The helper that does what this page asks" },
    detail: helperSeenAt ? `Last heard of ${whenIn(helperSeenAt, now)}` : "Never heard of",
    trailing: isHelperHere ? (
      <StatusChip label="Listening" tone="success" size="sm" />
    ) : (
      <StatusChip label={helperSeenAt ? "Silent" : "Not set up"} tone="danger" size="sm" />
    ),
  };
}

/** Whether GitHub answers. It is the server that asks, so nobody knows while that is silent. */
function gitHubState(board: UpdatesBoard, now: Date) {
  if (isGitHubHeard(board, now)) return { label: "Answers", tone: "success" } as const;
  const isAsked = board.isHelperHere && board.report?.github?.fetchedAt;
  return { label: isAsked ? "No answer" : "Not known now", tone: "neutral", icon: null } as const;
}

function gitHubRow(board: UpdatesBoard, now: Date): FactRow {
  const fetchedAt = board.report?.github?.fetchedAt;
  return {
    ...{ key: "github", label: "GitHub", value: "New versions and their tests" },
    detail: fetchedAt ? `Last read ${whenIn(fetchedAt, now)}. It needs no key` : "Not read yet",
    trailing: <StatusChip {...gitHubState(board, now)} size="sm" />,
  };
}

const keyRows = ({ sets }: ProviderKeys): readonly FactRow[] =>
  sets.map((view) => {
    const { name, provider, use } = KEY_SETS[view.set];
    return {
      ...{ key: view.set, label: provider, value: name, detail: use },
      trailing: <StatusChip {...keySetStatus(view)} size="sm" />,
    };
  });

export interface ConnectionsSystemProps {
  readonly known: Known;
  /** The keys couldn't be read. */
  readonly isError: boolean;
  readonly now: Date;
  readonly onKeys: () => void;
}

/** What AMPM leans on outside itself, and whether each is there. The keys themselves are pasted on the other tab. */
export function ConnectionsSystem({ known, isError, now, onKeys }: ConnectionsSystemProps) {
  const { board, keys } = known;
  return (
    <SystemPanel system="connections" known={known} now={now}>
      <FactRows
        items={[helperRow(board, now), gitHubRow(board, now), ...(keys ? keyRows(keys) : [])]}
      />
      {keys || isError ? null : <Skeleton className="h-12 w-full" />}
      <Row>
        <Button variant="secondary" icon="key" onPress={onKeys} testID="developer-to-keys">
          Open Keys
        </Button>
      </Row>
    </SystemPanel>
  );
}
