import { useState } from "react";

import { useSetGuestReminders } from "@ampm/api-client";
import { isAppError, type GuestReminders, type InvitationListItem } from "@ampm/core";
import { Button, SegmentedControl, Select, Sheet, Stack, Text } from "@ampm/ui";

import { useSheetChange } from "@/features/weddings/use-sheet-change";

import { OTHERS_READ } from "./guest-messages.format";
import {
  remindersDraft,
  remindersRequest,
  rhythmWords,
  SAME,
  type RemindersDraft,
} from "./reminders.format";

interface FormProps {
  readonly projectId: string;
  readonly reminders: GuestReminders;
  /** The reminders the family said yes to. */
  readonly ready: readonly InvitationListItem[];
  readonly onClose: () => void;
}

const asksWhoseWords = (error: Error): boolean =>
  isAppError(error) && (error.details ?? []).some(({ path }) => path === "othersRead");

function useRemindersForm({ projectId, reminders, ready, onClose }: FormProps) {
  const [draft, setDraft] = useState<RemindersDraft>(() => remindersDraft(reminders, ready));
  // Only a reminder with words for each side asks whose the others read, and the server knows which has.
  const [asksOthers, setAsksOthers] = useState(reminders.othersRead !== null);
  const set = useSetGuestReminders(projectId);
  const change = useSheetChange(onClose);
  const request = remindersRequest(draft);
  const submit = (): void => {
    if (request === null || set.isPending) return;
    const isAsked = (error: Error): boolean => {
      if (!asksWhoseWords(error)) return false;
      setAsksOthers(true);
      return true;
    };
    change(
      set,
      request,
      () => ({ title: "Reminders go out by themselves", tone: "success" }),
      isAsked,
    );
  };
  return {
    draft,
    patch: (part: Partial<RemindersDraft>) => setDraft((before) => ({ ...before, ...part })),
    asksOthers,
    isReady: request !== null && (!asksOthers || draft.othersRead !== null),
    isPending: set.isPending,
    submit,
  };
}

/** Whose words the homes of both sides read, once the chosen reminder has words for each. */
function OthersRead({
  draft,
  patch,
}: Pick<ReturnType<typeof useRemindersForm>, "draft" | "patch">) {
  return (
    <Stack gap={2}>
      <Text variant="label">
        Each side has its own words. Whose do the homes of both sides read?
      </Text>
      <SegmentedControl
        accessibilityLabel="Whose words they read"
        options={OTHERS_READ}
        value={draft.othersRead ?? ""}
        onChange={(value) => patch({ othersRead: value === "groom" ? "groom" : "bride" })}
        testID="reminders-others"
      />
    </Stack>
  );
}

function RemindersForm(props: FormProps) {
  const { reminders, ready } = props;
  const { draft, patch, asksOthers, isReady, isPending, submit } = useRemindersForm(props);
  const options = ready.map(({ id, title }) => ({ value: id, label: title }));
  return (
    <Stack gap={4}>
      <Text>
        {`They go to the homes that haven’t answered, ${rhythmWords(reminders.policy).toLowerCase()}. In the morning, by WhatsApp or email, and never after the last day to answer.`}
      </Text>
      <Select
        label="Which reminder"
        value={draft.invitationId || null}
        options={options}
        onChange={(invitationId) => patch({ invitationId })}
        testID="reminders-which"
      />
      {options.length > 1 ? (
        <Select
          label="For the homes that read Hindi"
          value={draft.hindiInvitationId}
          options={[{ value: SAME, label: "The same one" }, ...options]}
          onChange={(hindiInvitationId) => patch({ hindiInvitationId })}
          testID="reminders-hindi"
        />
      ) : null}
      {asksOthers ? <OthersRead draft={draft} patch={patch} /> : null}
      <Button
        size="lg"
        fullWidth
        disabled={!isReady}
        loading={isPending}
        onPress={submit}
        testID="reminders-save"
      >
        {reminders.invitation ? "Save" : "Switch them on"}
      </Button>
    </Stack>
  );
}

/**
 * Chooses the reminder that goes out by itself (TW-41, D-375), one for the homes that read Hindi, and whose words the
 * others read. Saving it switches the reminders on.
 *
 *   <RemindersSheet isOpen={isChoosing} projectId={projectId} reminders={reminders} ready={ready} onClose={close} />
 */
export function RemindersSheet({ isOpen, ...props }: FormProps & { readonly isOpen: boolean }) {
  return (
    <Sheet
      open={isOpen}
      onClose={props.onClose}
      title="Remind them by itself"
      testID="reminders-sheet"
    >
      {isOpen ? <RemindersForm {...props} /> : null}
    </Sheet>
  );
}
