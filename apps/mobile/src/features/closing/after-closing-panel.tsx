import { useClosingList } from "@ampm/api-client";
import { indiaDay, type WeddingProjectStaffView } from "@ampm/core";

import { FactRows } from "@/components/fact-rows";
import { Panel } from "@/components/panel";

import { afterFacts } from "./closing.format";

/**
 * What closing a wedding does, said before it is done (AClosing, D-427): nobody changes it, how long its family still
 * reads it, and that it is kept. Nothing until that is known.
 *
 *   <AfterClosingPanel wedding={wedding} />
 */
export function AfterClosingPanel({
  wedding: { id, status },
}: {
  readonly wedding: Pick<WeddingProjectStaffView, "id" | "status">;
}) {
  const list = useClosingList(id).data;
  if (!list) return null;
  return (
    <Panel title="After you close it" testID="closing-after">
      <FactRows isNarrow items={afterFacts(list, indiaDay(new Date()), status === "closure")} />
    </Panel>
  );
}
