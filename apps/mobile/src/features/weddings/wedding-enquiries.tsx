import { useState } from "react";

import { useStaffAccess, useStaffEnquiries, useWeddingOpenRecords } from "@ampm/api-client";
import type { WeddingProjectStaffView } from "@ampm/core";
import { Button, Skeleton } from "@ampm/ui";

import { Panel } from "@/components/panel";
import { PartError } from "@/features/day-phone/part-error";
import { EnquiryList } from "@/features/accounts/account-enquiries";
import { usePageLink } from "@/navigation/use-page-link";

import { AddRecordsSheet } from "./add-records-sheet";
import { useWeddingPermissions } from "./use-wedding-permissions";

interface WeddingProps {
  readonly wedding: WeddingProjectStaffView;
}

/** The way to add what else the client has with AMPM; there only when they have something, for who may edit. */
function AddRecords({ wedding }: WeddingProps) {
  const [isOpen, setIsOpen] = useState(false);
  const { canEdit } = useWeddingPermissions();
  const mayAdd = canEdit(wedding) && wedding.status !== "closed";
  const records = useWeddingOpenRecords(wedding.id, { enabled: mayAdd }).data;
  const isNone =
    !records || Object.values(records).every((kind: readonly unknown[]) => kind.length === 0);
  if (!mayAdd || isNone) return null;
  return (
    <>
      <Button
        variant="secondary"
        size="sm"
        icon="plus"
        onPress={() => setIsOpen(true)}
        accessibilityLabel="Add what else the client has with us"
        testID="wedding-add-records"
      >
        Add
      </Button>
      <AddRecordsSheet
        wedding={wedding}
        records={records}
        open={isOpen}
        onClose={() => setIsOpen(false)}
      />
    </>
  );
}

/**
 * The hotels asked for this wedding, each opening its enquiry; hidden from a role that reads none. What a client
 * asks once their wedding is there joins it by itself; the rest is added from here (D-347).
 *
 *   <WeddingEnquiries wedding={wedding} />
 */
export function WeddingEnquiries({ wedding }: WeddingProps) {
  const link = usePageLink();
  const canRead = useStaffAccess().holds("consultancy.enquiries.read");
  const enquiries = useStaffEnquiries({ projectId: wedding.id }, { enabled: canRead });
  if (!canRead) return null;
  const title = "Hotel enquiries";
  if (enquiries.isError) {
    return (
      <PartError title={title} error={enquiries.error} onRetry={() => void enquiries.refetch()} />
    );
  }
  return (
    <Panel title={title} trailing={<AddRecords wedding={wedding} />} testID="wedding-enquiries">
      {enquiries.isPending ? (
        <Skeleton className="h-16 w-full" />
      ) : (
        <EnquiryList
          items={enquiries.data.items}
          hasMore={Boolean(enquiries.data.nextCursor)}
          linkTo={(enquiryId) => link(`/enquiries/${enquiryId}`)}
          none="None for this wedding."
        />
      )}
    </Panel>
  );
}
