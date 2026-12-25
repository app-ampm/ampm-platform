import { View } from "react-native";

import {
  Avatar,
  DataTable,
  ListItem,
  Row,
  StatusChip,
  Text,
  useLayoutAt,
  type DataTableColumn,
} from "@ampm/ui";

import { TableCard } from "@/features/hotels-admin/table-card";
import { usePageLink } from "@/navigation/use-page-link";

import { inboxSpoken, kindAndHolder, KINDS, waitedFor, type InboxItem } from "./inbox.format";

/** How long they have waited, in the alert colour and said to be late once it is. */
function Waited({ item, now }: { readonly item: InboxItem; readonly now: Date }) {
  return (
    <Row gap={2} align="center">
      <Text weight="extrabold" tone={item.isLate ? "alert" : "primary"}>
        {waitedFor(item, now)}
      </Text>
      {item.isLate ? <StatusChip label="Late" tone="danger" size="sm" /> : null}
    </Row>
  );
}

/** Whose it is, over what they said. */
function From({ item: { who, line } }: { readonly item: InboxItem }) {
  return (
    <Row gap={3} align="center">
      <Avatar name={who} />
      <View className="min-w-0 flex-1 gap-0.5">
        <Text weight="extrabold" numberOfLines={1}>
          {who}
        </Text>
        <Text tone="muted" numberOfLines={2} className="text-md">
          {line}
        </Text>
      </View>
    </Row>
  );
}

/** 580 in all, which fits beside the menu from 768. */
const columnsAt = (now: Date): DataTableColumn<InboxItem>[] => [
  {
    key: "from",
    header: "From",
    width: 220,
    grow: true,
    render: (item) => <From item={item} />,
  },
  {
    key: "kind",
    header: "Kind",
    width: 100,
    render: ({ kind }) => <Text>{KINDS[kind].label}</Text>,
  },
  {
    key: "with",
    header: "With",
    width: 130,
    render: ({ holder }) => (
      <Text tone={holder === null ? "muted" : "primary"}>{holder ?? "Nobody yet"}</Text>
    ),
  },
  {
    key: "waiting",
    header: "Waiting",
    width: 130,
    render: (item) => <Waited item={item} now={now} />,
  },
];

export interface InboxListProps {
  readonly items: readonly InboxItem[];
  readonly now: Date;
}

/** A card for each on a phone: who, what, how long, and who has it. */
function InboxRows({ items, now }: InboxListProps) {
  const link = usePageLink();
  return items.map((item) => (
    <ListItem
      key={item.key}
      tone="night"
      title={item.who}
      subtitle={item.line}
      meta={kindAndHolder(item)}
      leading={<Avatar name={item.who} tone="highlight" />}
      trailing={<Waited item={item} now={now} />}
      trailingAlign="start"
      {...link(item.href)}
      accessibilityLabel={inboxSpoken(item, now)}
      testID={`inbox-${item.key}`}
    />
  ));
}

/**
 * All that waits for AMPM as one list: a table on a paper card from 768, a card each on a phone. Each opens the
 * page its own list opens.
 *
 *   <InboxList items={items} now={new Date()} />
 */
export function InboxList({ items, now }: InboxListProps) {
  const link = usePageLink();
  const isTable = useLayoutAt("md");
  if (!isTable) return <InboxRows items={items} now={now} />;
  return (
    <TableCard testID="inbox-table">
      <DataTable
        columns={columnsAt(now)}
        rows={items}
        keyExtractor={({ key }) => key}
        rowLink={({ href }) => link(href)}
        rowAccessibilityLabel={(item) => inboxSpoken(item, now)}
      />
    </TableCard>
  );
}
