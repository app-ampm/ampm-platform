import { useRouter } from "expo-router";
import { useState } from "react";

import { useStaffEnquiries } from "@ampm/api-client";
import { formatDayRange, type AccountContactView, type HotelEnquiryStaffView } from "@ampm/core";
import {
  Button,
  Card,
  ListItem,
  Row,
  SectionError,
  Skeleton,
  Stack,
  StatusChip,
  Text,
} from "@ampm/ui";

import {
  enquiryQueueLine,
  proposalTag,
  staffEnquiryBadge,
} from "../consultancy-admin/consultancy-admin.format";

import { NewEnquirySheet } from "./new-enquiry-sheet";

/**
 * One of the client's enquiries: the hotel (the client is the page), guests and age, the stay as data,
 * and the status with the newest proposal's tag at the right. Opens the enquiry (TW-27).
 */
function AccountEnquiryRow({
  enquiry,
  onPress,
}: {
  readonly enquiry: HotelEnquiryStaffView;
  readonly onPress: () => void;
}) {
  const badge = staffEnquiryBadge[enquiry.status];
  const proposal = proposalTag(enquiry.latestProposal);
  const title = enquiry.hotelName ?? "Hotel enquiry";
  const subtitle = enquiryQueueLine(enquiry);
  const stay = formatDayRange(enquiry.dateFrom, enquiry.dateTo);
  return (
    <ListItem
      title={title}
      subtitle={subtitle}
      meta={formatDayRange(enquiry.dateFrom, enquiry.dateTo, { style: "data" })}
      trailing={
        <Stack gap={1} align="end">
          <StatusChip label={badge.label} tone={badge.tone} size="sm" />
          {proposal ? <StatusChip label={proposal.label} tone={proposal.tone} size="sm" /> : null}
        </Stack>
      }
      onPress={onPress}
      accessibilityLabel={[title, badge.label, proposal?.label, subtitle, stay]
        .filter(Boolean)
        .join(", ")}
      testID={`account-enquiry-${enquiry.id}`}
    />
  );
}

/** The loaded enquiries in one card; a longer history says only the newest page shows. */
function EnquiryList({
  items,
  hasMore,
  onOpen,
}: {
  readonly items: readonly HotelEnquiryStaffView[];
  readonly hasMore: boolean;
  readonly onOpen: (enquiryId: string) => void;
}) {
  return (
    <Card padding="sm">
      <Stack gap={2}>
        {items.map((enquiry) => (
          <AccountEnquiryRow
            key={enquiry.id}
            enquiry={enquiry}
            onPress={() => onOpen(enquiry.id)}
          />
        ))}
        {hasMore ? (
          <Text variant="bodySmall" tone="muted">{`Showing the newest ${items.length}.`}</Text>
        ) : null}
      </Stack>
    </Card>
  );
}

/** The loaded enquiries, or the empty line when there are none. */
function EnquiryListOrEmpty(props: Parameters<typeof EnquiryList>[0]) {
  if (props.items.length > 0) return <EnquiryList {...props} />;
  return (
    <Text variant="bodySmall" tone="muted">
      No hotel enquiries yet. One appears when the client asks for help with a hotel.
    </Text>
  );
}

export interface AccountEnquiriesProps {
  readonly accountId: string;
  /** Whether the reader may see enquiries (`consultancy.enquiries.read`); no request otherwise. */
  readonly canRead: boolean;
  /** Whether they may open one for a client (create key and §7, D-229): New enquiry beside the heading. */
  readonly canCreate: boolean;
  /** The account's contacts, whose portal logins are who an enquiry can be opened for. */
  readonly contacts: readonly AccountContactView[];
}

/** The heading, with New enquiry and its sheet for a reader who may open one for a client. */
function EnquiriesHeading({
  accountId,
  canCreate,
  contacts,
}: Pick<AccountEnquiriesProps, "accountId" | "canCreate" | "contacts">) {
  const [isCreating, setCreating] = useState(false);
  return (
    <Row gap={2} align="center" justify="between">
      <Text variant="heading">Hotel enquiries</Text>
      {canCreate ? (
        <>
          <Button
            variant="secondary"
            size="sm"
            icon="plus"
            onPress={() => setCreating(true)}
            testID="enquiry-new"
          >
            New enquiry
          </Button>
          <NewEnquirySheet
            open={isCreating}
            onClose={() => setCreating(false)}
            accountId={accountId}
            contacts={contacts}
          />
        </>
      ) : null}
    </Row>
  );
}

/**
 * The client's hotel enquiries (TW-13 Hotels), newest first, each opening the enquiry; Sales and the
 * Hotel team open a new one for a client here (D-229). Hidden for a role without the enquiry grant; a
 * refused load hides it too (SectionError), a failed one retries.
 */
export function AccountEnquiries({
  accountId,
  canRead,
  canCreate,
  contacts,
}: AccountEnquiriesProps) {
  const router = useRouter();
  const enquiries = useStaffEnquiries({ accountId }, { enabled: canRead });
  if (!canRead) return null;
  if (enquiries.isError) {
    return (
      <SectionError
        title="Hotel enquiries"
        error={enquiries.error}
        onRetry={() => void enquiries.refetch()}
      />
    );
  }
  return (
    <Stack gap={2} testID="account-enquiries">
      <EnquiriesHeading accountId={accountId} canCreate={canCreate} contacts={contacts} />
      {enquiries.isPending ? (
        <Skeleton className="h-16 w-full" />
      ) : (
        <EnquiryListOrEmpty
          items={enquiries.data?.items ?? []}
          hasMore={Boolean(enquiries.data?.nextCursor)}
          onOpen={(enquiryId) => router.push(`/enquiries/${enquiryId}`)}
        />
      )}
    </Stack>
  );
}
