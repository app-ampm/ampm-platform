import { useState } from "react";

import { useAddEnquiryEvent } from "@ampm/api-client";
import { HOTEL_ENQUIRY_EVENT_MAX, type HotelEnquiryStaffView } from "@ampm/core";
import { InternalPanel, useToast } from "@ampm/ui";

import {
  boxesOf,
  clientBoxHelp,
  EMPTY_ENTRY,
  ENTRY_KINDS,
  entryRequest,
  tellsClient,
  type EntryDraft,
  type EntryKind,
} from "./activity-entry";
import { errorMessage, textError } from "./consultancy-admin.form";
import { ChoiceChips, FormCard, FormInput } from "./consultancy-admin.form-widgets";

type Enquiry = Pick<HotelEnquiryStaffView, "id" | "status">;

function useEntryForm(enquiryId: string, onDone: () => void) {
  const toast = useToast();
  const add = useAddEnquiryEvent(enquiryId);
  const [draft, setDraft] = useState<EntryDraft>(EMPTY_ENTRY);
  const request = entryRequest(draft);
  const change = (part: Partial<EntryDraft>): void => setDraft((now) => ({ ...now, ...part }));
  const submit = (): void => {
    if (request === null || add.isPending) return;
    const title = tellsClient(request)
      ? "Saved. The client has been notified."
      : "Saved for the team only.";
    add.mutate(request, {
      onSuccess: () => {
        toast.show({ title, tone: "success" });
        onDone();
      },
      onError: (error) =>
        toast.show({ title: errorMessage(error, "Could not save this"), tone: "danger" }),
    });
  };
  return { draft, change, submit, ready: request !== null, pending: add.isPending };
}

/**
 * Write into the enquiry's activity (TW-27, D-261). What the hotel said and what the client reads are
 * two boxes: the first sits in the internal panel and the server never sends it to a client; the second
 * is written for them. So a private rate in the hotel's reply cannot reach the client by a wrong choice.
 *
 *   <ActivityEntryForm enquiry={enquiry} onDone={close} />
 */
export function ActivityEntryForm({
  enquiry,
  onDone,
}: {
  readonly enquiry: Enquiry;
  readonly onDone: () => void;
}) {
  const form = useEntryForm(enquiry.id, onDone);
  return (
    <FormCard
      title="Add to activity"
      submitLabel="Save"
      ready={form.ready}
      pending={form.pending}
      onSubmit={form.submit}
      onCancel={onDone}
      testID="activity-entry-form"
    >
      <ChoiceChips
        label="What are you adding?"
        options={ENTRY_KINDS}
        selected={form.draft.kind}
        onSelect={(kind) => form.change({ kind })}
        disabled={form.pending}
      />
      <EntryBoxes form={form} status={enquiry.status} />
    </FormCard>
  );
}

/** The boxes the chosen kind has; keyed by kind, so one's error never greets the next. */
function EntryBoxes({
  form,
  status,
}: {
  readonly form: ReturnType<typeof useEntryForm>;
  readonly status: Enquiry["status"];
}) {
  const { kind, teamWords, clientWords } = form.draft;
  const boxes = boxesOf(kind);
  return (
    <>
      {boxes.team ? (
        <TeamBox
          key={`team-${kind}`}
          kind={kind}
          value={teamWords}
          onChange={(words) => form.change({ teamWords: words })}
        />
      ) : null}
      {boxes.client ? (
        <ClientBox
          key={`client-${kind}`}
          kind={kind}
          status={status}
          value={clientWords}
          onChange={(words) => form.change({ clientWords: words })}
        />
      ) : null}
    </>
  );
}

interface BoxProps {
  readonly kind: EntryKind;
  readonly value: string;
  readonly onChange: (text: string) => void;
}

/** The team's words, in the internal panel: never sent to a client. */
function TeamBox({ kind, value, onChange }: BoxProps) {
  const isReply = kind === "hotel_response";
  return (
    <InternalPanel className="rounded" testID="activity-team-box">
      <FormInput
        label={isReply ? "What the hotel said" : "Note"}
        multiline
        required
        maxLength={HOTEL_ENQUIRY_EVENT_MAX}
        testID="activity-team-words"
        value={value}
        onChangeText={onChange}
        placeholder={isReply ? "Free on your dates, holding until 31 Oct" : "What was discussed"}
        error={textError(value, isReply ? "Write what the hotel said" : "Write the note")}
      />
    </InternalPanel>
  );
}

/** The client's words: optional beside a hotel's reply, the whole entry for an update. */
function ClientBox({
  kind,
  status,
  value,
  onChange,
}: BoxProps & { readonly status: Enquiry["status"] }) {
  const isUpdate = kind === "client_update";
  return (
    <FormInput
      label={isUpdate ? "What the client will read" : "Tell the client"}
      multiline
      required={isUpdate}
      maxLength={HOTEL_ENQUIRY_EVENT_MAX}
      testID="activity-client-words"
      value={value}
      onChangeText={onChange}
      placeholder="Your dates are free. The hotel will hold them until 31 October."
      helpText={clientBoxHelp(kind, status)}
      error={isUpdate ? textError(value, "Write what the client will read") : undefined}
    />
  );
}
