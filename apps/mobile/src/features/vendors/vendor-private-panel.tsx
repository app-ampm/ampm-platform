import { InternalPanel, Stack } from "@ampm/ui";

import type { VendorProfile } from "@ampm/core";

import type { VendorPermissions } from "./use-vendor-permissions";
import { VendorContactPart } from "./vendor-contact-part";
import { VendorNotesPart } from "./vendor-notes-part";

export interface VendorPrivatePanelProps extends Pick<VendorPermissions, "contact" | "notes"> {
  readonly vendor: Pick<VendorProfile, "id" | "name">;
}

/**
 * Who AMPM rings at a vendor and what it thinks of them, in one box behind a lock (AVendorEdit): each part only for
 * whoever may read it, and no box at all for someone who may read neither.
 *
 *   <VendorPrivatePanel vendor={vendor} contact={contact} notes={notes} />
 */
export function VendorPrivatePanel({ vendor, contact, notes }: VendorPrivatePanelProps) {
  if (!contact.canRead && !notes.canRead) return null;
  const what = [contact.canRead ? "contact" : null, notes.canRead ? "notes" : null]
    .filter(Boolean)
    .join(" and ");
  return (
    <InternalPanel
      label={`${what.charAt(0).toUpperCase()}${what.slice(1)}. Only the team sees this`}
      testID="vendor-private"
    >
      <Stack gap={5}>
        {contact.canRead ? <VendorContactPart vendor={vendor} canWrite={contact.canWrite} /> : null}
        {notes.canRead ? <VendorNotesPart vendorId={vendor.id} canWrite={notes.canWrite} /> : null}
      </Stack>
    </InternalPanel>
  );
}
