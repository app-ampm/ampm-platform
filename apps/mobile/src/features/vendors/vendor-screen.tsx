import type { ReactNode } from "react";

import type { VendorProfile } from "@ampm/core";
import { Button, Screen, ScreenHeader, useLayoutAt } from "@ampm/ui";

import { NotePanel } from "@/components/note-panel";
import { PageColumns } from "@/components/page-columns";
import { StatusMark } from "@/components/status-mark";
import { VendorAskedPanel } from "@/features/vendor-prices/vendor-asked-panel";
import { VendorWeddingsPanel } from "@/features/wedding-vendors/vendor-weddings-panel";
import { useBackTo } from "@/navigation/use-back-to";
import { usePageLink } from "@/navigation/use-page-link";

import { useVendorPermissions } from "./use-vendor-permissions";
import { VendorAboutPanel, WhatFamiliesSee } from "./vendor-about-panel";
import { VendorBankPanel } from "./vendor-bank-panel";
import { VendorDaysPanel } from "./vendor-days-panel";
import { VendorFrame } from "./vendor-frame";
import { VendorPrivatePanel } from "./vendor-private-panel";
import { VendorWork } from "./vendor-work";
import { vendorEditHref, vendorLine, vendorPreviewHref, vendorStatusWords } from "./vendors.format";

interface VendorPageProps {
  readonly vendor: VendorProfile;
}

function VendorHeader({ vendor }: VendorPageProps) {
  const back = useBackTo("/vendors");
  const link = usePageLink();
  const { canEdit } = useVendorPermissions();
  return (
    <ScreenHeader
      title={vendor.name}
      subtitle={vendorLine(vendor)}
      onBack={back}
      backLabel="All vendors"
      badge={<StatusMark {...vendorStatusWords(vendor.status)} testID="vendor-status" />}
      actions={
        <>
          <Button
            variant="secondary"
            {...link(vendorPreviewHref(vendor.id))}
            testID="vendor-preview-link"
          >
            See it as a family
          </Button>
          {canEdit ? (
            <Button {...link(vendorEditHref(vendor.id))} testID="vendor-edit-link">
              Edit
            </Button>
          ) : null}
        </>
      }
    />
  );
}

/** Said beside whom to ring, to whoever reads it. */
const FAMILIES_GET_NO_NUMBER = {
  title: "Families don’t get the number",
  text: "They see the name, the work and our price. You can show the contact on one wedding, once they’ve chosen.",
} as const;

/**
 * What stands beside the vendor, each part for the few who read it: when it is free, what it asked AMPM, where it is
 * paid; and what everyone on the team reads. What somebody may not read is not even asked for.
 */
function VendorSide({ vendor }: VendorPageProps) {
  const { contact, bank, days, canReadQuotes } = useVendorPermissions();
  return (
    <>
      {days.canRead ? <VendorDaysPanel vendorId={vendor.id} canWrite={days.canWrite} /> : null}
      {canReadQuotes ? <VendorAskedPanel vendorId={vendor.id} /> : null}
      {bank.canRead ? <VendorBankPanel vendor={vendor} canAttach={bank.canWrite} /> : null}
      <VendorAboutPanel vendor={vendor} />
      {contact.canRead ? <NotePanel icon="lock" {...FAMILIES_GET_NO_NUMBER} /> : null}
    </>
  );
}

/** A phone has whom to ring first, since that is what the page is opened for there; a desk has it at the side. */
function VendorParts({ vendor }: VendorPageProps) {
  const isStacked = !useLayoutAt("lg");
  const { contact, notes, photos, canReadWeddings } = useVendorPermissions();
  const ring = <VendorPrivatePanel vendor={vendor} contact={contact} notes={notes} />;
  return (
    <PageColumns
      look="close"
      main={
        <>
          {isStacked ? ring : null}
          <WhatFamiliesSee vendor={vendor} />
          <VendorWork vendor={vendor} photos={photos} />
          {canReadWeddings ? <VendorWeddingsPanel vendorId={vendor.id} /> : null}
        </>
      }
      side={
        <>
          {isStacked ? null : ring}
          <VendorSide vendor={vendor} />
        </>
      }
    />
  );
}

export interface VendorScreenProps {
  readonly vendorId: string;
  readonly tabBar?: ReactNode;
}

/**
 * TW-61, one of AMPM's vendors (AVendorEdit, D-329): what families see of it, its work and the weddings it was offered
 * for (D-330), with their contracts and what is paid (D-335); and beside them, each for the few who may read it, who to
 * ring and what the team thinks of it, when it is free, what it asked AMPM (D-332) and where it is paid.
 *
 *   <VendorScreen vendorId={vendorId} tabBar={<AppTabBar />} />
 */
export function VendorScreen({ vendorId, tabBar }: VendorScreenProps) {
  return (
    <VendorFrame
      vendorId={vendorId}
      title="Vendor"
      home="/vendors"
      backLabel="All vendors"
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
