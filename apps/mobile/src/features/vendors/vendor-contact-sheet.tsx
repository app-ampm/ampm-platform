import { useWriteVendorContact } from "@ampm/api-client";
import { vendorContactRequest, type VendorContact } from "@ampm/core";
import { Button, Input, Sheet, Stack } from "@ampm/ui";

import { useSheetDraft } from "@/features/hotels-admin/use-sheet-form";
import { useSheetChange } from "@/features/weddings/use-sheet-change";

import { faultsOf } from "./vendor-faults";

export interface VendorContactSheetProps {
  readonly vendorId: string;
  readonly contact: VendorContact;
  readonly isOpen: boolean;
  readonly onClose: () => void;
}

const draftFrom = ({ contactName, phone, email }: VendorContact) => ({
  contactName: contactName ?? "",
  phone: phone ?? "",
  email: email ?? "",
});

/** The three fields, their checks and the save of the whole contact: one left empty is cleared. */
function useContactForm({ vendorId, contact, isOpen, onClose }: VendorContactSheetProps) {
  const write = useWriteVendorContact(vendorId);
  const send = useSheetChange(onClose);
  const form = useSheetDraft(isOpen, contact, draftFrom);
  const checked = vendorContactRequest.safeParse(form.draft);
  const submit = (): void => {
    if (write.isPending) return;
    if (!checked.success) return form.setShowErrors(true);
    send(write, checked.data, () => ({ title: "The contact is saved", tone: "success" }));
  };
  const errors = form.showErrors && !checked.success ? faultsOf(checked.error.issues) : {};
  return { ...form, errors, submit, isPending: write.isPending };
}

type FieldsProps = Pick<ReturnType<typeof useContactForm>, "draft" | "patch" | "errors">;

function ContactFields({ draft, patch, errors }: FieldsProps) {
  return (
    <Stack gap={4}>
      <Input
        label="Name"
        value={draft.contactName}
        onChangeText={(contactName) => patch({ contactName })}
        errorText={errors["contactName"]}
        autoCapitalize="words"
        testID="vendor-contact-name"
      />
      <Input
        label="Phone"
        value={draft.phone}
        onChangeText={(phone) => patch({ phone })}
        errorText={errors["phone"]}
        helpText="Only the Vendor Coordinator and the Super Admin see it"
        keyboardType="phone-pad"
        testID="vendor-contact-phone"
      />
      <Input
        label="Email"
        value={draft.email}
        onChangeText={(email) => patch({ email })}
        errorText={errors["email"]}
        keyboardType="email-address"
        autoCapitalize="none"
        testID="vendor-contact-email"
      />
    </Stack>
  );
}

/**
 * Write down who AMPM rings at a vendor (TW-61): a name, a phone and an email, none of which must be given.
 *
 *   <VendorContactSheet vendorId={id} contact={contact} isOpen={isEditing} onClose={close} />
 */
export function VendorContactSheet(props: VendorContactSheetProps) {
  const { draft, patch, errors, submit, isPending } = useContactForm(props);
  return (
    <Sheet
      open={props.isOpen}
      onClose={props.onClose}
      title="Contact"
      footer={
        <Button fullWidth loading={isPending} onPress={submit} testID="vendor-contact-save">
          Save
        </Button>
      }
      testID="vendor-contact-sheet"
    >
      <ContactFields draft={draft} patch={patch} errors={errors} />
    </Sheet>
  );
}
