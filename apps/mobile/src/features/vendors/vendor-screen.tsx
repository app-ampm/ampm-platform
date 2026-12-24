import type { ReactNode } from "react";

import type { VendorProfile } from "@ampm/core";
import {
  Button,
  Columns,
  Row,
  Screen,
  ScreenHeader,
  Stack,
  StatusChip,
  useLayoutAt,
} from "@ampm/ui";

import { VendorAskedPanel } from "@/features/vendor-prices/vendor-asked-panel";
import { VendorWeddingsPanel } from "@/features/wedding-vendors/vendor-weddings-panel";
import { useBackTo } from "@/navigation/use-back-to";
import { usePageLink } from "@/navigation/use-page-link";

import { useVendorPermissions, type VendorPermissions } from "./use-vendor-permissions";
import { VendorAboutPanel } from "./vendor-about-panel";
import { VendorBankPanel } from "./vendor-bank-panel";
import { VendorContactCard } from "./vendor-contact-card";
import { VendorDaysPanel } from "./vendor-days-panel";
import { VendorFrame } from "./vendor-frame";
import { VendorNotesPanel } from "./vendor-notes-panel";
import { VendorWork } from "./vendor-work";
import { vendorEditHref, vendorLine, vendorPreviewHref, vendorStatusWords } from "./vendors.format";

interface VendorPageProps {
  readonly vendor: VendorProfile;
}

function VendorHeader({ vendor }: VendorPageProps) {
  const back = useBackTo("/vendors");
  const link = usePageLink();
  const { canEdit } = useVendorPermissions();
  const { label, tone } = vendorStatusWords(vendor.status);
  return (
    <ScreenHeader
      title={vendor.name}
      subtitle={vendorLine(vendor)}
      onBack={back}
      backLabel="Back to the vendors"
      badge={<StatusChip label={label} tone={tone} />}
      actions={
        <Row gap={3} wrap>
          <Button
            variant="secondary"
            size="sm"
            icon="eye"
            {...link(vendorPreviewHref(vendor.id))}
            testID="vendor-preview-link"
          >
            See what families see
          </Button>
          {canEdit ? (
            <Button
              variant="secondary"
              size="sm"
              icon="edit"
              {...link(vendorEditHref(vendor.id))}
              testID="vendor-edit-link"
            >
              Edit
            </Button>
          ) : null}
        </Row>
      }
    />
  );
}

type PartsProps<Part extends keyof VendorPermissions> = VendorPageProps &
  Pick<VendorPermissions, Part>;

function VendorFacts({ vendor, days, canReadWeddings }: PartsProps<"days" | "canReadWeddings">) {
  return (
    <>
      <VendorAboutPanel vendor={vendor} />
      {days.canRead ? <VendorDaysPanel vendorId={vendor.id} canWrite={days.canWrite} /> : null}
      {canReadWeddings ? <VendorWeddingsPanel vendorId={vendor.id} /> : null}
    </>
  );
}

/** What few of the team read: what the vendor asked, where it is paid, and what AMPM thinks of it. */
function VendorTeamParts({
  vendor,
  bank,
  notes,
  canReadQuotes,
}: PartsProps<"bank" | "notes" | "canReadQuotes">) {
  return (
    <>
      {canReadQuotes ? <VendorAskedPanel vendorId={vendor.id} /> : null}
      {bank.canRead ? <VendorBankPanel vendor={vendor} canAttach={bank.canWrite} /> : null}
      {notes.canRead ? <VendorNotesPanel vendorId={vendor.id} canWrite={notes.canWrite} /> : null}
    </>
  );
}

/**
 * The page's parts, those its reader may have: what few people read is not even asked for otherwise. A phone has who
 * to ring first, since that is what the page is opened for there.
 */
function VendorParts({ vendor }: VendorPageProps) {
  const isWide = useLayoutAt("lg");
  const permissions = useVendorPermissions();
  const { contact, notes, bank, days, photos, canReadWeddings, canReadQuotes } = permissions;
  const work = <VendorWork vendor={vendor} photos={photos} />;
  const ring = contact.canRead ? (
    <VendorContactCard vendor={vendor} canWrite={contact.canWrite} />
  ) : null;
  const facts = <VendorFacts vendor={vendor} days={days} canReadWeddings={canReadWeddings} />;
  const team = <VendorTeamParts {...{ vendor, bank, notes, canReadQuotes }} />;
  const hasSide = contact.canRead || bank.canRead || notes.canRead || canReadQuotes;
  if (!isWide || !hasSide) {
    return (
      <Stack gap={4.5}>
        {work}
        {ring}
        {facts}
        {team}
      </Stack>
    );
  }
  return (
    <Columns ratios={[2, 1]} gap={4.5} align="start">
      <Stack key="main" gap={4.5}>
        {work}
        {facts}
      </Stack>
      <Stack key="side" gap={4.5}>
        {ring}
        {team}
      </Stack>
    </Columns>
  );
}

export interface VendorScreenProps {
  readonly vendorId: string;
  readonly tabBar?: ReactNode;
}

/**
 * TW-61, one of AMPM's vendors (Admin-Vendor, D-329): its work, what it does and where, when it is free and the
 * weddings it was offered for (D-330), with their contracts and what is paid (D-335); and, each for the few who may
 * read it, who to ring, what it asked AMPM (D-332), where it is paid and what the team thinks of it.
 *
 *   <VendorScreen vendorId={vendorId} tabBar={<AppTabBar />} />
 */
export function VendorScreen({ vendorId, tabBar }: VendorScreenProps) {
  return (
    <VendorFrame
      vendorId={vendorId}
      title="Vendor"
      home="/vendors"
      backLabel="Back to the vendors"
      tabBar={tabBar}
    >
      {(vendor) => (
        <Screen width="wide" tabBar={tabBar} header={<VendorHeader vendor={vendor} />}>
          <VendorParts vendor={vendor} />
        </Screen>
      )}
    </VendorFrame>
  );
}
