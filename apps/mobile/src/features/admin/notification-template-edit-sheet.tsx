import { useEffect, useState } from "react";

import { useUpdateNotificationTemplates } from "@ampm/api-client";
import { listInWords, type NotificationTemplates } from "@ampm/core";
import { Button, Callout, Input, Sheet, Stack, Text, Toggle, useToast } from "@ampm/ui";

import { messageName } from "./message-names";
import {
  templateChannelLabel,
  templatePlaceholders,
  TEMPLATE_CHANNELS,
  type TemplateChannel,
  type TemplateEntry,
} from "./notification-templates.format";
import {
  CHANNEL_FIELDS,
  templateDraftFromValue,
  templateFieldKey,
  templateFromDraft,
  validateTemplateDraft,
  type ChannelDraft,
  type TemplateDraft,
  type TemplateValidation,
} from "./notification-template.edit";

/** The parts as they are written in the words: "{{name}} and {{link}}". */
function filledIn(names: readonly string[]): string {
  return listInWords(names.map((name) => `{{${name}}}`));
}

type SetEnabled = (channel: TemplateChannel, enabled: boolean) => void;
type SetField = (channel: TemplateChannel, key: string, value: string) => void;

function clearFieldError(prev: TemplateValidation, key: string): TemplateValidation {
  if (!prev.fieldErrors[key] && prev.formError === undefined) return prev;
  return {
    fieldErrors: Object.fromEntries(Object.entries(prev.fieldErrors).filter(([k]) => k !== key)),
  };
}

/** The edit form's state, validation and submission; kept out of the view so each stays small. */
function useTemplateEditForm(
  entry: TemplateEntry | null,
  allTemplates: NotificationTemplates,
  onClose: () => void,
) {
  const toast = useToast();
  const update = useUpdateNotificationTemplates();
  const [draft, setDraft] = useState<TemplateDraft | null>(null);
  const [validation, setValidation] = useState<TemplateValidation>({ fieldErrors: {} });
  useEffect(() => {
    if (entry) {
      setDraft(templateDraftFromValue(entry.template));
      setValidation({ fieldErrors: {} });
    }
  }, [entry]);
  const setEnabled: SetEnabled = (channel, enabled) =>
    setDraft((prev) => (prev ? { ...prev, [channel]: { ...prev[channel], enabled } } : prev));
  const setField: SetField = (channel, key, value) => {
    setDraft((prev) =>
      prev
        ? {
            ...prev,
            [channel]: { ...prev[channel], fields: { ...prev[channel].fields, [key]: value } },
          }
        : prev,
    );
    setValidation((prev) => clearFieldError(prev, templateFieldKey(channel, key)));
  };
  const submit = (): void => {
    if (update.isPending || !entry || !draft) return;
    const result = validateTemplateDraft(draft);
    if (!result.value) return setValidation(result);
    // One template is one slice of the record, so an edit writes the whole record back.
    update.mutate(
      { ...allTemplates, [entry.key]: result.value },
      {
        onSuccess: () => {
          toast.show({ title: "Message saved", tone: "success" });
          onClose();
        },
        onError: () => toast.show({ title: "We couldn’t save the message", tone: "danger" }),
      },
    );
  };
  return { draft, setEnabled, setField, validation, submit, pending: update.isPending };
}

interface ChannelEditorProps {
  readonly channel: TemplateChannel;
  readonly draft: ChannelDraft;
  readonly validation: TemplateValidation;
  readonly setEnabled: SetEnabled;
  readonly setField: SetField;
}

/** One channel: a switch to use it, and — when on — its content fields. */
function ChannelEditor({ channel, draft, validation, setEnabled, setField }: ChannelEditorProps) {
  return (
    <Stack gap={2}>
      <Toggle
        label={templateChannelLabel(channel)}
        value={draft.enabled}
        onValueChange={(next) => setEnabled(channel, next)}
        testID={`template-channel-${channel}`}
      />
      {draft.enabled
        ? CHANNEL_FIELDS[channel].map((field) => (
            <Input
              key={field.key}
              label={field.label}
              multiline={field.multiline}
              value={draft.fields[field.key] ?? ""}
              onChangeText={(next) => setField(channel, field.key, next)}
              errorText={validation.fieldErrors[templateFieldKey(channel, field.key)]}
              helpText={field.help}
              testID={`template-field-${channel}-${field.key}`}
            />
          ))
        : null}
    </Stack>
  );
}

export interface NotificationTemplateEditSheetProps {
  readonly entry: TemplateEntry | null;
  /** The whole record, so an edited template is merged back without dropping the others. */
  readonly allTemplates: NotificationTemplates;
  readonly onClose: () => void;
}

/**
 * Change one message's words (`admin.configurations.update`, Super Admin). Each way out has a switch and,
 * when on, its own fields; the parts AMPM fills in are listed as they are typed. On save the message is
 * put back into the whole record and written through the configuration endpoint; the server decides.
 *
 *   <NotificationTemplateEditSheet entry={editing} allTemplates={all} onClose={close} />
 */
export function NotificationTemplateEditSheet({
  entry,
  allTemplates,
  onClose,
}: NotificationTemplateEditSheetProps) {
  const { draft, setEnabled, setField, validation, submit, pending } = useTemplateEditForm(
    entry,
    allTemplates,
    onClose,
  );
  const variables = draft ? templatePlaceholders(templateFromDraft(draft)) : [];
  return (
    <Sheet
      open={entry !== null}
      onClose={onClose}
      title={entry ? messageName(entry.key) : "Message"}
      size="full"
      testID="notification-template-edit"
      footer={
        <Button
          fullWidth
          loading={pending}
          onPress={submit}
          testID="notification-template-edit-submit"
        >
          Save
        </Button>
      }
    >
      {entry && draft ? (
        <Stack gap={4}>
          {variables.length > 0 ? (
            <Text tone="muted">{`AMPM fills in ${filledIn(variables)}. Keep the double brackets.`}</Text>
          ) : null}
          {validation.formError ? <Callout kind="danger" title={validation.formError} /> : null}
          {TEMPLATE_CHANNELS.map((channel) => (
            <ChannelEditor
              key={channel}
              channel={channel}
              draft={draft[channel]}
              validation={validation}
              setEnabled={setEnabled}
              setField={setField}
            />
          ))}
        </Stack>
      ) : null}
    </Sheet>
  );
}
