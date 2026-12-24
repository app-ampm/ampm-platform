import type { Href } from "expo-router";

import { useStaffAccess } from "@ampm/api-client";
import { formatShortDay, type StaffApproval, type WeddingProjectStaffView } from "@ampm/core";
import { Button, Stack, Text } from "@ampm/ui";

import { Panel } from "@/components/panel";
import { useDesignPermissions } from "@/features/wedding-designs/use-design-permissions";
import { useInvitationPermissions } from "@/features/wedding-invitations/use-invitation-permissions";
import { useVendorOptionPermissions } from "@/features/wedding-vendors/use-vendor-option-permissions";
import {
  weddingDesignHref,
  weddingInvitationHref,
  weddingVendorHref,
} from "@/features/weddings/weddings.format";
import { usePageLink } from "@/navigation/use-page-link";

interface AskedProps {
  readonly wedding: WeddingProjectStaffView;
  readonly approval: StaffApproval;
}

/** Where the next version is made: the hotel's enquiry, the vendor's page, the design's or the invitation's; undefined for who may not open it. */
function useWritingPage({ wedding, approval: { opens } }: AskedProps): Href | undefined {
  const readsEnquiries = useStaffAccess().holds("consultancy.enquiries.read");
  const { canOpen: readsVendors } = useVendorOptionPermissions(wedding);
  const { canOpen: readsDesigns } = useDesignPermissions(wedding);
  const { canOpen: readsInvitations } = useInvitationPermissions(wedding);
  if (opens.entityType === "hotel_enquiry" && readsEnquiries) return `/enquiries/${opens.entityId}`;
  if (opens.entityType === "vendor_assignment" && readsVendors) {
    return weddingVendorHref(wedding.id, opens.entityId);
  }
  if (opens.entityType === "design_item" && readsDesigns) {
    return weddingDesignHref(wedding.id, opens.entityId);
  }
  if (opens.entityType === "invitation" && readsInvitations) {
    return weddingInvitationHref(wedding.id, opens.entityId);
  }
  return undefined;
}

/** Those whose versions are added on a page of their own, not written afresh. */
const ADDED: readonly StaffApproval["recordType"][] = ["design_version", "invitation_version"];

function Asked(props: AskedProps) {
  const { approval } = props;
  const link = usePageLink();
  const page = useWritingPage(props);
  const { title, answers, versionNumber, recordType } = approval;
  const last = answers.at(-1);
  if (!last) return null;
  const on = formatShortDay(last.decidedAt, new Date());
  return (
    <Stack gap={2.5} testID={`changes-${approval.id}`}>
      {last.comment ? <Text className="text-lg">{`“${last.comment}”`}</Text> : null}
      <Text tone="muted">{`${last.approver.name}, ${on}, on ${title}`}</Text>
      {page ? (
        <Button variant="secondary" {...link(page)}>
          {`${ADDED.includes(recordType) ? "Add" : "Write"} version ${versionNumber + 1}`}
        </Button>
      ) : null}
    </Stack>
  );
}

export interface ChangesAskedProps extends Pick<AskedProps, "wedding"> {
  /** Those a newer version has not answered yet; the caller shows no card for none. */
  readonly approvals: readonly StaffApproval[];
}

/** What the family asked to change and AMPM has not sent again yet (Admin-Approvals), in their words. */
export function ChangesAsked({ wedding, approvals }: ChangesAskedProps) {
  return (
    <Panel title="Changes asked" tone="night" testID="changes-asked">
      <Stack gap={5}>
        {approvals.map((approval) => (
          <Asked key={approval.id} wedding={wedding} approval={approval} />
        ))}
      </Stack>
    </Panel>
  );
}
