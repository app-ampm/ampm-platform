import { useGuestSettings, useWriteGuestSettings } from "@ampm/api-client";
import { guestSettingsRequest, type GuestSettings } from "@ampm/core";
import { Button, DateInput, Input, SectionError, Sheet, Skeleton, Stack, Toggle } from "@ampm/ui";

import { faultsOf } from "@/lib/faults-of";
import { useSheetDraft } from "@/features/hotels-admin/use-sheet-form";
import { useSheetChange } from "@/features/weddings/use-sheet-change";

import { useGuestPermissions } from "./use-guest-permissions";

export interface GuestAskingSheetProps {
  readonly projectId: string;
  readonly isOpen: boolean;
  readonly onClose: () => void;
}

const draftFrom = (settings: GuestSettings | undefined) => ({
  replyBy: settings?.replyBy ?? "",
  rsvpPhone: settings?.rsvpPhone ?? "",
  rsvpHours: settings?.rsvpHours ?? "",
  asksTravel: settings?.asksTravel ?? false,
  asksRooms: settings?.asksRooms ?? false,
  asksIdentity: settings?.asksIdentity ?? false,
  isShownToFamily: settings?.isShownToFamily ?? false,
});

function useAskingForm({ projectId, isOpen, onClose }: GuestAskingSheetProps) {
  const settings = useGuestSettings(projectId, { enabled: isOpen });
  const write = useWriteGuestSettings(projectId);
  const send = useSheetChange(onClose);
  const form = useSheetDraft(isOpen, settings.data, draftFrom);
  const { draft } = form;
  const checked = guestSettingsRequest.safeParse({ ...draft, replyBy: draft.replyBy || null });
  const submit = (): void => {
    if (write.isPending) return;
    if (!checked.success) return form.setShowErrors(true);
    send(write, checked.data, () => ({ title: "Saved", tone: "success" }));
  };
  const errors = form.showErrors && !checked.success ? faultsOf(checked.error.issues) : {};
  return { ...form, settings, errors, submit, isPending: write.isPending };
}

type Form = ReturnType<typeof useAskingForm>;

/** The last day to answer, and whom a guest rings. */
function WhenAndWhom({ draft, patch, errors }: Form) {
  return (
    <>
      <DateInput
        label="Answer by"
        value={draft.replyBy}
        onChange={(replyBy) => patch({ replyBy })}
        errorText={errors["replyBy"] ? "Write a day, such as 20 Nov 2026" : undefined}
        testID="asking-reply-by"
      />
      <Input
        label="Phone guests can ring"
        value={draft.rsvpPhone}
        onChangeText={(rsvpPhone) => patch({ rsvpPhone })}
        errorText={errors["rsvpPhone"]}
        keyboardType="phone-pad"
        testID="asking-phone"
      />
      <Input
        label="When somebody answers it"
        value={draft.rsvpHours}
        onChangeText={(rsvpHours) => patch({ rsvpHours })}
        placeholder="e.g. 10 am to 7 pm, Monday to Saturday"
        errorText={errors["rsvpHours"]}
        testID="asking-hours"
      />
    </>
  );
}

/**
 * Asking for an identity document (D-392): the Super Admin's to turn on, where AMPM has a safe place for them, and
 * anyone's to turn off who sets the rest.
 */
function AskIdentity({ draft, patch, settings }: Form) {
  const { canAskIdentity } = useGuestPermissions();
  const { asksIdentity = false, canAskIdentity: hasStore = false } = settings.data ?? {};
  if (!asksIdentity && !(canAskIdentity && hasStore)) return null;
  return (
    <Toggle
      label="Ask for an identity document"
      description="A passport, a voter ID or a driving licence, never an Aadhaar card. Only those you let can open one."
      value={draft.asksIdentity}
      onValueChange={(next) => patch({ asksIdentity: next })}
      testID="asking-identity"
    />
  );
}

function AskingFields(form: Form) {
  const { draft, patch, settings } = form;
  if (settings.isError) {
    return (
      <SectionError
        title="How guests are asked"
        error={settings.error}
        onRetry={() => void settings.refetch()}
      />
    );
  }
  if (!settings.data) return <Skeleton className="h-48 w-full" testID="asking-loading" />;
  return (
    <Stack gap={4}>
      <WhenAndWhom {...form} />
      <Toggle
        label="Ask when they arrive and leave"
        value={draft.asksTravel}
        onValueChange={(asksTravel) => patch({ asksTravel })}
        testID="asking-travel"
      />
      <Toggle
        label="Ask what room they need"
        value={draft.asksRooms}
        onValueChange={(asksRooms) => patch({ asksRooms })}
        testID="asking-rooms"
      />
      <AskIdentity {...form} />
      <Toggle
        label="Show the family who is coming"
        description="Names, functions and replies. Never a phone, or what somebody told us about their food or health."
        value={draft.isShownToFamily}
        onValueChange={(isShownToFamily) => patch({ isShownToFamily })}
        testID="asking-shown"
      />
    </Stack>
  );
}

/**
 * How this wedding asks its guests (D-354): until when, whom they ring, and what else they are asked.
 *
 *   <GuestAskingSheet projectId={id} isOpen={isOpen} onClose={close} />
 */
export function GuestAskingSheet(props: GuestAskingSheetProps) {
  const form = useAskingForm(props);
  return (
    <Sheet
      open={props.isOpen}
      onClose={props.onClose}
      title="How guests are asked"
      footer={
        <Button
          fullWidth
          disabled={!form.settings.data}
          loading={form.isPending}
          onPress={form.submit}
          testID="asking-save"
        >
          Save
        </Button>
      }
      testID="asking-sheet"
    >
      <AskingFields {...form} />
    </Sheet>
  );
}
