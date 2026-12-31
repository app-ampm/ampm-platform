import { useState } from "react";

import { useAddEnquiryEvent } from "@ampm/api-client";
import { HOTEL_ENQUIRY_EVENT_MAX, type HotelEnquiryStaffView } from "@ampm/core";
import { Button, FormArea, InternalPanel, useToast } from "@ampm/ui";

import {
  boxesOf,
  clientBoxHelp,
  EMPTY_ENTRY,
  entryKinds,
  entryRequest,
  saveLabel,
  tellsClient,
  type EntryDraft,
  type EntryKind,
} from "./activity-entry";
import { errorMessage, textError } from "./consultancy-admin.form";
import { ChoiceChips, FormInput } from "./consultancy-admin.form-widgets";

type Enquiry = Pick<HotelEnquiryStaffView, "id" | "status">;

interface EntryFormProps {
  readonly enquiry: Enquiry;
  /** What the client is called: "Ananya". */
  readonly callName: string;
}

function useEntryForm(enquiryId: string) {
  const toast = useToast();
  const add = useAddEnquiryEvent(enquiryId);
  const [draft, setDraft] = useState<EntryDraft>(EMPTY_ENTRY);
  // Counts what has been saved, so that the empty boxes after it say nothing is missing yet.
  const [round, setRound] = useState(0);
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
        setDraft((now) => ({ ...EMPTY_ENTRY, kind: now.kind }));
        setRound((now) => now + 1);
      },
      onError: (error) =>
        toast.show({ title: errorMessage(error, "Could not save this"), tone: "danger" }),
    });
  };
  return { draft, change, submit, request, round, pending: add.isPending };
}

/**
 * Write on a request (TW-27, D-261). What the hotel said and what the client reads are two boxes: the first sits in the
 * internal panel and the server never sends it to a client; the second is written for them. So a private rate in the
 * hotel's reply cannot reach the client by a wrong choice, and the button says who will read what it saves.
 *
 *   <ActivityEntryForm enquiry={enquiry} callName="Ananya" />
 */
export function ActivityEntryForm({ enquiry, callName }: EntryFormProps) {
  const form = useEntryForm(enquiry.id);
  const { kind } = form.draft;
  return (
    <FormArea gap={4} testID="activity-entry-form">
      <ChoiceChips
        label="Who is it for?"
        isLabelHidden
        options={entryKinds(callName)}
        selected={kind}
        onSelect={(next) => form.change({ kind: next })}
        disabled={form.pending}
      />
      <EntryBoxes form={form} status={enquiry.status} callName={callName} />
      <Button loading={form.pending} disabled={form.request === null} onPress={form.submit}>
        {saveLabel(form.request, kind, callName)}
      </Button>
    </FormArea>
  );
}

/** The boxes the chosen kind has; keyed by kind and by round, so one's error never greets the next. */
function EntryBoxes({
  form,
  status,
  callName,
}: {
  readonly form: ReturnType<typeof useEntryForm>;
  readonly status: Enquiry["status"];
  readonly callName: string;
}) {
  const { kind, teamWords, clientWords } = form.draft;
  const boxes = boxesOf(kind);
  const box = `${kind}-${form.round}`;
  return (
    <>
      {boxes.team ? (
        <TeamBox
          key={`team-${box}`}
          kind={kind}
          value={teamWords}
          onChange={(words) => form.change({ teamWords: words })}
        />
      ) : null}
      {boxes.client ? (
        <ClientBox
          key={`client-${box}`}
          kind={kind}
          status={status}
          callName={callName}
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
    <InternalPanel testID="activity-team-box">
      <FormInput
        label={isReply ? "What the hotel said" : "Note"}
        multiline
        required
        maxLength={HOTEL_ENQUIRY_EVENT_MAX}
        testID="activity-team-words"
        value={value}
        onChangeText={onChange}
        placeholder={isReply ? "e.g. Free on your dates, held until 31 Oct" : "What was discussed"}
        error={textError(value, isReply ? "Write what the hotel said" : "Write the note")}
      />
    </InternalPanel>
  );
}

interface ClientBoxProps extends BoxProps {
  readonly status: Enquiry["status"];
  readonly callName: string;
}

/** The client's words: optional beside a hotel's reply, the whole entry for an update. */
function ClientBox({ kind, status, callName, value, onChange }: ClientBoxProps) {
  const isUpdate = kind === "client_update";
  return (
    <FormInput
      label={isUpdate ? `What ${callName} will read` : `Tell ${callName}`}
      multiline
      required={isUpdate}
      maxLength={HOTEL_ENQUIRY_EVENT_MAX}
      testID="activity-client-words"
      value={value}
      onChangeText={onChange}
      placeholder="e.g. Your dates are free. The hotel will hold them until 31 October."
      helpText={clientBoxHelp(kind, status)}
      error={isUpdate ? textError(value, `Write what ${callName} will read`) : undefined}
    />
  );
}
