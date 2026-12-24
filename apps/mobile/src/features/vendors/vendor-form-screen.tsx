import { useRouter } from "expo-router";

import { useMe } from "@ampm/api-client";
import type { VendorProfile } from "@ampm/core";
import { EmptyState, Screen, ScreenHeader, Stack } from "@ampm/ui";

import { FormGate } from "@/components/form-gate";
import { FormSaveBar } from "@/components/form-save-bar";
import { UnsavedSheet } from "@/components/unsaved-sheet";
import { useBackTo } from "@/navigation/use-back-to";
import { useUnsavedPage } from "@/navigation/use-unsaved-page";

import { RemoveVendorPanel } from "./remove-vendor-panel";
import { useVendorForm } from "./use-vendor-form";
import { useVendorPermissions } from "./use-vendor-permissions";
import { VendorFormFields } from "./vendor-form-fields";
import { VendorFrame } from "./vendor-frame";
import { vendorHref, VENDORS_OFF } from "./vendors.format";

const NOT_FOR_THIS_ROLE = {
  icon: "lock",
  title: "Not available for your role",
  description: "The Vendor Coordinator and the Super Admin keep the vendors.",
} as const;

function FormHeader({ vendor }: { readonly vendor: VendorProfile | null }) {
  const back = useBackTo(vendor ? vendorHref(vendor.id) : "/vendors");
  return vendor ? (
    <ScreenHeader title={`Edit ${vendor.name}`} onBack={back} backLabel="Back to the vendor" />
  ) : (
    <ScreenHeader
      title="Add a vendor"
      subtitle="Their name and what they do. The rest can wait."
      onBack={back}
      backLabel="Back to the vendors"
    />
  );
}

/** A vendor being added (`null`) or changed: its cards, and the one button at the foot. */
function VendorFormPage({ vendor }: { readonly vendor: VendorProfile | null }) {
  const router = useRouter();
  const back = useBackTo(vendor ? vendorHref(vendor.id) : "/vendors");
  const { canRemove } = useVendorPermissions();
  const form = useVendorForm(vendor);
  const page = useUnsavedPage(form.isChanged);
  const onSave = (): void =>
    form.save((vendorId) =>
      page.moveOn(() => (vendor ? back() : router.replace(vendorHref(vendorId)))),
    );
  const unchanged = vendor ? "Nothing changed yet" : null;
  return (
    <Screen
      width="wide"
      header={<FormHeader vendor={vendor} />}
      footer={
        <FormSaveBar
          label={vendor ? "Save" : "Add them"}
          status={form.isChanged ? "Not saved yet" : unchanged}
          isSaving={form.isSaving}
          onSave={onSave}
          testID="vendor-save"
        />
      }
    >
      <Stack gap={4.5}>
        <VendorFormFields form={form} />
        {vendor && canRemove ? (
          <RemoveVendorPanel
            vendor={vendor}
            onRemoved={() => page.moveOn(() => router.replace("/vendors"))}
          />
        ) : null}
      </Stack>
      <UnsavedSheet {...page} />
    </Screen>
  );
}

/** The form once the vendor has been read; what is typed then outlives any later read of it. */
function EditVendor({ vendorId }: { readonly vendorId: string }) {
  const { canEdit } = useVendorPermissions();
  const back = useBackTo(vendorHref(vendorId));
  return (
    <VendorFrame
      vendorId={vendorId}
      title="Edit vendor"
      home={vendorHref(vendorId)}
      backLabel="Back to the vendor"
    >
      {(vendor) =>
        canEdit ? (
          <VendorFormPage vendor={vendor} />
        ) : (
          <Screen
            width="wide"
            header={
              <ScreenHeader title="Edit vendor" onBack={back} backLabel="Back to the vendor" />
            }
          >
            <EmptyState {...NOT_FOR_THIS_ROLE} testID="vendor-not-editable" />
          </Screen>
        )
      }
    </VendorFrame>
  );
}

export interface VendorFormScreenProps {
  /** The vendor to change; left out to add one. */
  readonly vendorId?: string | undefined;
}

/**
 * Adds a vendor, or changes one's profile, on a page of its own (TW-61, D-329). A new one needs only a name and what
 * it does, and opens its page once it is there, where the rest is written. Leaving asks first while anything is not
 * saved.
 *
 *   <VendorFormScreen />                     // a new vendor
 *   <VendorFormScreen vendorId={vendorId} /> // one on the list
 */
export function VendorFormScreen({ vendorId }: VendorFormScreenProps) {
  const isMeKnown = useMe().data !== undefined;
  const { isOff, canCreate } = useVendorPermissions();
  if (vendorId !== undefined) return <EditVendor vendorId={vendorId} />;
  const closed = isOff ? VENDORS_OFF : NOT_FOR_THIS_ROLE;
  return (
    <FormGate
      title="Add a vendor"
      signInTitle="Sign in to add a vendor"
      home="/vendors"
      closed={isMeKnown && !canCreate ? closed : undefined}
    >
      <VendorFormPage vendor={null} />
    </FormGate>
  );
}
