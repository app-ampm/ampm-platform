import { useClientApprovals } from "@ampm/api-client";
import type { ClientApproval } from "@ampm/core";
import {
  Icon,
  ListItem,
  LoadMore,
  Row,
  Section,
  SectionError,
  Skeleton,
  Stack,
  Text,
  useLayoutAt,
} from "@ampm/ui";

import { RowList } from "@/components/row-list";
import { StatusMark } from "@/components/status-mark";

import { ApprovalRow } from "./approval-row";
import { decidedChip, decidedLine } from "./decided.format";
import { RecordPicture } from "./record-picture";
import { useApprovalLink } from "./use-approval-link";
import { useReaderId } from "./use-reader-id";

export interface DecidedListProps {
  /** Heads the list; left out on the page that has the title already. */
  readonly title?: string | undefined;
  /** The reader's family has more than one wedding, so each says which it is for. */
  readonly hasMany: boolean;
  /** In the narrow column at the left of a desk: a small panel each, without its picture. */
  readonly isBeside?: boolean | undefined;
}

interface DecidedRowProps extends Pick<DecidedListProps, "hasMany" | "isBeside"> {
  readonly approval: ClientApproval;
}

function DecidedRow({ approval, hasMany, isBeside = false }: DecidedRowProps) {
  const isWide = useLayoutAt("md");
  const readerId = useReaderId();
  const link = useApprovalLink()(approval);
  const chip = decidedChip(approval, readerId);
  const settled = decidedLine(approval, readerId, new Date());
  const line = hasMany ? `${approval.wedding.name}. ${settled}` : settled;
  const shared = {
    title: `${approval.title}, version\u00A0${approval.versionNumber}`,
    testID: `decided-${approval.id}`,
  };
  if (isBeside) return <ApprovalRow {...shared} {...{ line, chip, link }} />;
  const words = <StatusMark {...chip} />;
  return (
    <ListItem
      {...shared}
      tone="plain"
      titleLines={3}
      subtitle={line}
      leading={
        <RecordPicture record={approval} isSmall className="h-13 w-16 rounded md:h-15.5 md:w-21" />
      }
      footer={isWide ? undefined : words}
      trailing={
        <Row gap={3} align="center">
          {isWide ? words : null}
          {link ? <Icon name="arrow-right" size="sm" tone="accent" /> : null}
        </Row>
      }
      {...link}
    />
  );
}

/** The rows as one list: beside the open one 6 apart, otherwise ruled. */
function DecidedRows({ hasMany, isBeside }: Omit<DecidedListProps, "title">) {
  const decided = useClientApprovals({ state: "settled" });
  if (decided.isPending) return <Skeleton className="h-40 w-full rounded-md" />;
  if (decided.isError) {
    return (
      <SectionError
        title="What you’ve decided"
        error={decided.error}
        onRetry={() => void decided.refetch()}
      />
    );
  }
  const rows = decided.items.map((approval) => (
    <DecidedRow key={approval.id} {...{ approval, hasMany, isBeside }} />
  ));
  return (
    <>
      {rows.length === 0 ? <Text>Nothing yet. Each answer you give is kept here.</Text> : null}
      {rows.length > 0 ? (
        isBeside ? (
          <Stack gap={1.5}>{rows}</Stack>
        ) : (
          <RowList>{rows}</RowList>
        )
      ) : null}
      <LoadMore
        hasMore={decided.hasMore}
        loading={decided.isLoadingMore}
        failed={decided.loadMoreError}
        onLoadMore={decided.loadMore}
        testID="decided-load-more"
      />
    </>
  );
}

/**
 * What the family has answered, the newest first: who said what and when, and the answers AMPM wrote down for them
 * (AApprovals).
 *
 *   <DecidedList title="Already decided" hasMany={false} />
 */
export function DecidedList({ title, ...rows }: DecidedListProps) {
  if (!title) return <DecidedRows {...rows} />;
  return (
    <Section title={title} testID="decided">
      <DecidedRows {...rows} />
    </Section>
  );
}
