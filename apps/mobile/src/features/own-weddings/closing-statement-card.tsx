import { isFeatureOn, useClientWeddings, useClosingStatement, useMe } from "@ampm/api-client";
import { isWeddingOver, WEDDING_DAY_FEATURE } from "@ampm/core";
import { Text } from "@ampm/ui";

import { Panel } from "@/components/panel";

import { OpenStatement } from "./open-statement";

/**
 * Once AMPM has settled a wedding's account, the family's statement of it: every invoice and every payment (CP-24, D-426).
 * Nothing stands here before that, nor when it can't be told: the page is about their budget.
 *
 *   <ClosingStatementCard projectId={wedding.id} />
 */
export function ClosingStatementCard({ projectId }: { readonly projectId: string }) {
  const isOn = isFeatureOn(useMe().data, WEDDING_DAY_FEATURE);
  const wedding = useClientWeddings().data?.items.find(({ id }) => id === projectId);
  const isOver = wedding !== undefined && isWeddingOver(wedding.status);
  const statement = useClosingStatement(projectId, { enabled: isOn && isOver });
  if (!isOn || !isOver || !statement.data?.isReady) return null;
  return (
    <Panel title="Your closing statement is ready" testID="closing-statement">
      <Text className="pb-1 text-md">
        Every invoice you had from AMPM and every payment you made.
      </Text>
      <OpenStatement projectId={projectId} label="Open the statement" />
    </Panel>
  );
}
