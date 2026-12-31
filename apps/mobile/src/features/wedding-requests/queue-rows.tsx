import { View } from "react-native";

import type { StaffClientRequest, StaffRequestView } from "@ampm/core";
import { ListItem, type PressTarget } from "@ampm/ui";

import { RowList } from "@/components/row-list";
import { StatusMark } from "@/components/status-mark";

import { requestLineFor, requestSpoken, rowEnd } from "./queue.format";

export interface QueueRowsProps {
  readonly requests: readonly StaffClientRequest[];
  readonly view: StaffRequestView;
  /** What a press on one does: it opens its page, or shows it beside the list. */
  readonly pressOf: (request: StaffClientRequest) => PressTarget;
  readonly showsWedding: boolean;
  readonly readerId: string | undefined;
  /** The one shown beside the list; undefined where the list is the page. */
  readonly chosenId?: string | undefined;
}

interface QueueRowProps extends Omit<QueueRowsProps, "requests"> {
  readonly request: StaffClientRequest;
}

function QueueRow(props: QueueRowProps) {
  const { request, view, pressOf, showsWedding, readerId, chosenId } = props;
  const line = { now: new Date(), showsWedding };
  const isChosen = request.id === chosenId;
  return (
    <ListItem
      tone="plain"
      title={request.title}
      titleLines={3}
      subtitle={requestLineFor(request, line)}
      trailing={<StatusMark {...rowEnd(request, view, readerId)} />}
      showChevron
      {...pressOf(request)}
      aria-current={isChosen ? "true" : undefined}
      accessibilityLabel={requestSpoken(request, { ...line, readerId })}
      className={
        chosenId === undefined ? undefined : isChosen ? "bg-surface-inset px-3.5" : "px-3.5"
      }
      testID={`request-${request.id}`}
    />
  );
}

/**
 * What the families ask, ruled rows for every width (AReqTeam): what, who and when, and at the end who has it, or in
 * gold that it is new.
 *
 *   <QueueRows requests={items} view="to_answer" pressOf={open} showsWedding={false} readerId={userId} />
 */
export function QueueRows({ requests, ...shared }: QueueRowsProps) {
  return (
    <View testID="requests-list">
      <RowList>
        {requests.map((request) => (
          <QueueRow key={request.id} request={request} {...shared} />
        ))}
      </RowList>
    </View>
  );
}
