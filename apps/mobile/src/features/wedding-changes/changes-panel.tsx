import { View } from "react-native";

import { useWeddingChanges } from "@ampm/api-client";
import { MONEY_CHANGES, type WeddingChange, type WeddingProjectStaffView } from "@ampm/core";
import { Button, cn, Row, Stack, Text } from "@ampm/ui";

import { Panel } from "@/components/panel";
import { PartError } from "@/features/day-phone/part-error";
import { taskHref } from "@/features/tasks/tasks.format";
import { teamRequestHref } from "@/features/wedding-requests/queue.format";
import { usePageLink } from "@/navigation/use-page-link";

import { changesTitle, changeWords, looksWords, madeWords, yourLook } from "./changes.format";

interface ChangeLineProps {
  readonly change: WeddingChange;
  readonly isFirst: boolean;
}

/** The way to the reader's own look, and to the request a change came from. */
function ChangeButtons({ change }: Pick<ChangeLineProps, "change">) {
  const link = usePageLink();
  const { what } = change;
  const yours = yourLook(change);
  // Whoever reads the whole budget, and so this change, reads what the family asks as well (permission-matrix §5).
  const request = what.kind === "client_request" ? what.request : null;
  if (!yours && !request) return null;
  return (
    <Row gap={2.5} wrap>
      {yours ? (
        <Button
          size="sm"
          variant="secondary"
          {...link(taskHref(yours.taskId))}
          testID="change-look"
        >
          Open your task
        </Button>
      ) : null}
      {request ? (
        <Button
          size="sm"
          variant="secondary"
          {...link(teamRequestHref(request.id))}
          testID="change-request"
        >
          See the request
        </Button>
      ) : null}
    </Row>
  );
}

function ChangeLine({ change, isFirst }: ChangeLineProps) {
  const now = new Date();
  const { title, detail } = changeWords(change.what, now);
  return (
    <View
      role="listitem"
      className={cn(
        "gap-3 py-3 md:flex-row md:items-center md:gap-5",
        isFirst ? "pt-0" : "border-t border-subtle",
      )}
      testID={`change-${change.id}`}
    >
      <Stack className="min-w-0 md:flex-1">
        <Text weight="extrabold">{title}</Text>
        <Text>{detail}</Text>
        <Text tone="muted" className="text-md">
          {`${madeWords(change, now)}. ${looksWords(change)}`}
        </Text>
      </Stack>
      <ChangeButtons change={change} />
    </View>
  );
}

export interface ChangesPanelProps {
  readonly wedding: Pick<WeddingProjectStaffView, "id">;
  /** Only what changed of the budget, on its own page. */
  readonly isOfMoney?: boolean | undefined;
}

/**
 * The large changes of a wedding that somebody has still to look at (TW-32, TW-36, D-327): what changed, who made
 * it, who has still to look, and the way to the reader's own task. Nothing while there is none, or while it loads.
 *
 *   <ChangesPanel wedding={wedding} />
 */
export function ChangesPanel({ wedding, isOfMoney = false }: ChangesPanelProps) {
  const changes = useWeddingChanges(wedding.id);
  if (changes.isError && !changes.data) {
    return (
      <PartError
        title="Changes to look at"
        error={changes.error}
        onRetry={() => void changes.refetch()}
      />
    );
  }
  const all = changes.data?.items ?? [];
  const items = isOfMoney ? all.filter(({ what }) => MONEY_CHANGES.has(what.kind)) : all;
  if (items.length === 0) return null;
  return (
    <Panel title={changesTitle(items.length)} testID="wedding-changes">
      <View accessibilityRole="list">
        {items.map((change, index) => (
          <ChangeLine key={change.id} change={change} isFirst={index === 0} />
        ))}
      </View>
    </Panel>
  );
}
