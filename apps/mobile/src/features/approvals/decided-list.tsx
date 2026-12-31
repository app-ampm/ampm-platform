import { View } from "react-native";

import { useClientApprovals } from "@ampm/api-client";
import type { ClientApproval } from "@ampm/core";
import { Card, ListItem, LoadMore, SectionError, Skeleton, StatusChip, Text } from "@ampm/ui";

import { Panel } from "@/components/panel";
import { useWindowClass } from "@/navigation/use-window-class";

import { decidedChip, decidedLine } from "./decided.format";
import { RecordPicture } from "./record-picture";
import { useApprovalLink } from "./use-approval-link";
import { useReaderId } from "./use-reader-id";

export interface DecidedListProps {
  /** Heads the card; left out on the page that has the title already. */
  readonly title?: string | undefined;
  /** The reader's family has more than one wedding, so each says which it is for. */
  readonly hasMany: boolean;
}

interface DecidedRowProps {
  readonly approval: ClientApproval;
  readonly hasMany: boolean;
  readonly isFirst: boolean;
}

function DecidedRow({ approval, hasMany, isFirst }: DecidedRowProps) {
  const { isWide } = useWindowClass();
  const readerId = useReaderId();
  const link = useApprovalLink()(approval);
  const chip = <StatusChip {...decidedChip(approval, readerId)} wraps />;
  const line = decidedLine(approval, readerId, new Date());
  return (
    <ListItem
      tone="plain"
      title={`${approval.title}, version\u00A0${approval.versionNumber}`}
      titleLines={3}
      subtitle={hasMany ? `${approval.wedding.name}. ${line}` : line}
      leading={<RecordPicture record={approval} className="h-12 w-16 rounded" isSmall />}
      {...(isWide ? { trailing: chip } : { footer: chip })}
      showChevron={link !== undefined}
      {...link}
      className={isFirst ? "border-t-0" : undefined}
      testID={`decided-${approval.id}`}
    />
  );
}

/**
 * What the family has answered, the newest first: who said what and when, and the answers AMPM wrote down
 * for them (Portal-Approvals' "Already decided").
 *
 *   <DecidedList title="Already decided" hasMany={false} />
 */
export function DecidedList({ title, hasMany }: DecidedListProps) {
  const decided = useClientApprovals({ state: "settled" });
  if (decided.isPending) return <Skeleton className="h-40 w-full rounded-xl md:rounded-3xl" />;
  if (decided.isError) {
    return (
      <SectionError
        title="What you’ve decided"
        error={decided.error}
        onRetry={() => void decided.refetch()}
      />
    );
  }
  const rows = (
    <View>
      {decided.items.length === 0 ? (
        <Text tone="muted">Nothing yet. Each answer you give is kept here.</Text>
      ) : null}
      {decided.items.map((approval, index) => (
        <DecidedRow key={approval.id} approval={approval} hasMany={hasMany} isFirst={index === 0} />
      ))}
      <LoadMore
        hasMore={decided.hasMore}
        loading={decided.isLoadingMore}
        failed={decided.loadMoreError}
        onLoadMore={decided.loadMore}
        testID="decided-load-more"
      />
    </View>
  );
  if (!title) return <Card className="rounded-xl md:rounded-3xl md:p-7">{rows}</Card>;
  return (
    <Panel title={title} tone="night" testID="decided">
      {rows}
    </Panel>
  );
}
