import { ListItem, StatusChip, Text } from "@ampm/ui";

import { holderWords, requestLineFor, requestSpoken, teamRequestChip } from "./queue.format";
import type { QueueListProps } from "./queue-table";

/**
 * What the families ask on a phone, a card each: what, who and when, where it stands and who has it.
 *
 *   <QueueRows requests={items} pressOf={open} showsWedding={false} readerId={userId} />
 */
export function QueueRows({ requests, pressOf, showsWedding, readerId }: QueueListProps) {
  const line = { now: new Date(), showsWedding };
  return requests.map((request) => (
    <ListItem
      key={request.id}
      tone="night"
      title={request.title}
      titleLines={2}
      subtitle={requestLineFor(request, line)}
      footer={
        <>
          <StatusChip {...teamRequestChip(request.status)} />
          <Text tone="muted" className="self-center text-md">
            {holderWords(request, readerId)}
          </Text>
        </>
      }
      {...pressOf(request)}
      accessibilityLabel={requestSpoken(request, { ...line, readerId })}
      testID={`request-${request.id}`}
    />
  ));
}
