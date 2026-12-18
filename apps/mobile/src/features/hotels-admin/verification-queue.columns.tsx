import type { VerificationQueueItem } from "@ampm/core";
import { Stack, StatusChip, Text, type DataTableColumn } from "@ampm/ui";

import { verificationSourceLabel } from "./hotels-admin.format";
import { FIELD_GROUP_LABELS, lastVerifiedText, queueDueLabel } from "./verification-queue.format";

type Column = DataTableColumn<VerificationQueueItem>;

const HOTEL: Column = {
  key: "hotel",
  header: "Hotel",
  width: 220,
  grow: true,
  render: (item) => (
    <Stack gap={1}>
      <Text variant="body" numberOfLines={1}>
        {item.hotelName}
      </Text>
      <Text variant="bodySmall" tone="muted" numberOfLines={1}>
        {item.destinationName}
      </Text>
    </Stack>
  ),
};

const GROUP: Column = {
  key: "group",
  header: "Field group",
  width: 130,
  render: (item) => <Text variant="body">{FIELD_GROUP_LABELS[item.fieldGroup]}</Text>,
};

const DUE: Column = {
  key: "due",
  header: "Due",
  width: 150,
  render: (item) => (
    <StatusChip
      label={queueDueLabel(item)}
      tone={item.status === "stale" ? "danger" : "warning"}
      size="sm"
    />
  ),
};

const SOURCE: Column = {
  key: "source",
  header: "How",
  width: 110,
  render: (item) => (
    <Text variant="bodySmall" tone="muted">
      {item.source ? verificationSourceLabel(item.source) : "—"}
    </Text>
  ),
};

/**
 * The queue's columns (TW-24): the hotel with its destination, the field group, when it is due, and who
 * last verified it and how. Below 768 the table stacks each row, so a phone reads them in full.
 */
const VERIFIED: Column = {
  key: "verified",
  header: "Last verified",
  width: 220,
  render: (item) => (
    <Text variant="bodySmall" tone="muted" numberOfLines={1}>
      {lastVerifiedText(item)}
    </Text>
  ),
};

export const VERIFICATION_QUEUE_COLUMNS: readonly Column[] = [HOTEL, GROUP, DUE, VERIFIED, SOURCE];
