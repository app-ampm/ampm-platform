import { useState } from "react";
import { View } from "react-native";

import { useStaffEnquiries } from "@ampm/api-client";
import { formatDayRange, type AccountContactView, type HotelEnquiryStaffView } from "@ampm/core";
import {
  Button,
  ListItem,
  SectionError,
  Skeleton,
  StatusChip,
  Text,
  type PageLink,
} from "@ampm/ui";

import { Panel } from "@/components/panel";
import { usePageLink } from "@/navigation/use-page-link";

import { proposalTag, staffEnquiryBadge } from "../consultancy-admin/consultancy-admin.format";

import { NewEnquirySheet } from "./new-enquiry-sheet";

const TITLE = "Hotel enquiries";

/** "12–14 Feb 2027, 250 guests": the stay they asked about and how many they are. */
function stayLine({ dateFrom, dateTo, guestEstimate }: HotelEnquiryStaffView): string {
  return `${formatDayRange(dateFrom, dateTo)}, ${guestEstimate} guests`;
}

/**
 * One of the client's enquiries: the hotel (the client is the page), the stay and the guests, the newest
 * proposal, and where it stands. Opens the enquiry (TW-27).
 */
function AccountEnquiryRow({
  enquiry,
  isFirst,
  ...link
}: PageLink & {
  readonly enquiry: HotelEnquiryStaffView;
  readonly isFirst: boolean;
}) {
  const badge = staffEnquiryBadge[enquiry.status];
  const proposal = proposalTag(enquiry.latestProposal)?.label;
  const title = enquiry.hotelName ?? "Hotel enquiry";
  const stay = stayLine(enquiry);
  return (
    <ListItem
      tone="plain"
      title={title}
      titleLines={2}
      subtitle={stay}
      meta={proposal}
      trailing={<StatusChip label={badge.label} tone={badge.tone} size="sm" />}
      showChevron
      {...link}
      accessibilityLabel={[title, badge.label, stay, proposal].filter(Boolean).join(", ")}
      className={isFirst ? "border-t-0" : undefined}
      testID={`account-enquiry-${enquiry.id}`}
    />
  );
}

export interface EnquiryListProps {
  readonly items: readonly HotelEnquiryStaffView[];
  readonly hasMore: boolean;
  readonly linkTo: (enquiryId: string) => PageLink;
  /** What an empty list says. */
  readonly none: string;
}

/**
 * The hotel enquiries of a page that is itself about the client or the wedding, so each is named by its
 * hotel; a longer history says only the newest show, and none says when one appears.
 *
 *   <EnquiryList items={items} hasMore={false} linkTo={linkTo} none="None yet." />
 */
export function EnquiryList({ items, hasMore, linkTo, none }: EnquiryListProps) {
  if (items.length === 0) return <Text tone="muted">{none}</Text>;
  return (
    <View>
      {items.map((enquiry, index) => (
        <AccountEnquiryRow
          key={enquiry.id}
          enquiry={enquiry}
          isFirst={index === 0}
          {...linkTo(enquiry.id)}
        />
      ))}
      {hasMore ? (
        <Text tone="muted" className="text-md">{`Showing the newest ${items.length}.`}</Text>
      ) : null}
    </View>
  );
}

export interface AccountEnquiriesProps {
  readonly accountId: string;
  /** Whether the reader may see enquiries (`consultancy.enquiries.read`); no request otherwise. */
  readonly canRead: boolean;
  /** Whether they may open one for a client (create key and §7, D-229): New enquiry beside the heading. */
  readonly canCreate: boolean;
  /** The account's contacts, whose sign-ins are who an enquiry can be opened for. */
  readonly contacts: readonly AccountContactView[];
}

/** New enquiry and its sheet, for a reader who may open one for a client. */
function NewEnquiry({
  accountId,
  contacts,
}: Pick<AccountEnquiriesProps, "accountId" | "contacts">) {
  const [isCreating, setCreating] = useState(false);
  return (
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
  );
}

/**
 * The client's hotel enquiries (TW-13), newest first, each opening the enquiry; Sales and the Hotel team
 * open a new one for a client here (D-229). Hidden for a role without the enquiry grant; a refused load
 * hides it too (SectionError), a failed one retries.
 *
 *   <AccountEnquiries accountId={id} canRead canCreate contacts={account.contacts} />
 */
export function AccountEnquiries({
  accountId,
  canRead,
  canCreate,
  contacts,
}: AccountEnquiriesProps) {
  const link = usePageLink();
  const enquiries = useStaffEnquiries({ accountId }, { enabled: canRead });
  if (!canRead) return null;
  if (enquiries.isError) {
    return (
      <SectionError
        title={TITLE}
        error={enquiries.error}
        onRetry={() => void enquiries.refetch()}
      />
    );
  }
  return (
    <Panel
      title={TITLE}
      trailing={canCreate ? <NewEnquiry accountId={accountId} contacts={contacts} /> : undefined}
      testID="account-enquiries"
    >
      {enquiries.isPending ? (
        <Skeleton className="h-16 w-full" />
      ) : (
        <EnquiryList
          items={enquiries.data.items}
          hasMore={Boolean(enquiries.data.nextCursor)}
          linkTo={(enquiryId) => link(`/enquiries/${enquiryId}`)}
          none="None yet. One shows here when they ask us about a hotel."
        />
      )}
    </Panel>
  );
}
