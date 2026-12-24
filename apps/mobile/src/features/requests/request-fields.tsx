import { CLIENT_REQUEST_TEXT_MAX } from "@ampm/core";
import { Avatar, Button, Callout, Input, Row, Select, Stack, Text, cn } from "@ampm/ui";

import { AboutField } from "./about-field";
import { askLabel, sendNote } from "./ask.format";
import { KindField } from "./kind-field";
import type { NewRequestForm } from "./use-new-request";

interface FormOf {
  readonly form: NewRequestForm;
}

/**
 * What a family writes a request with: the wedding, where they have more than one, whether it is a question, a
 * change or help, what it is about, and their own words. Give it a paper card.
 *
 *   <Panel title="A new request"><RequestFields form={form} /><RequestSend form={form} /></Panel>
 */
export function RequestFields({ form }: FormOf) {
  return (
    <Stack gap={4} testID="request-form">
      {form.errorText ? <Callout kind="danger" title={form.errorText} /> : null}
      {form.wedding.options.length > 0 ? (
        <Select
          label="Which wedding?"
          options={form.wedding.options}
          value={form.wedding.chosen?.id ?? null}
          onChange={form.wedding.choose}
          testID="request-wedding"
        />
      ) : null}
      <KindField
        label="What do you need?"
        kinds={form.kinds}
        kind={form.draft.kind}
        onKind={form.draft.chooseKind}
      />
      <AboutField
        label="What’s it about?"
        choices={form.about}
        chosenKey={form.draft.aboutKey}
        onToggle={form.draft.toggleAbout}
      />
      <Input
        label={askLabel(form.draft.kind)}
        value={form.draft.words}
        onChangeText={form.draft.setWords}
        multiline
        maxLength={CLIENT_REQUEST_TEXT_MAX}
        required
        testID="request-words"
      />
    </Stack>
  );
}

/** Sends it, to whoever runs the wedding by name. */
export function RequestSend({ form }: FormOf) {
  return (
    <Button
      fullWidth
      onPress={form.send}
      disabled={!form.canSend}
      loading={form.isSending}
      testID="request-send"
    >
      {`Send to ${form.lead.name}`}
    </Button>
  );
}

/** Who checks it, and that a change of the plan or the price is theirs to approve first. */
export function RequestPromise({ form, hasFace }: FormOf & { readonly hasFace: boolean }) {
  const { lead } = form;
  return (
    <Row gap={3}>
      {hasFace && lead.fullName ? (
        <Avatar name={lead.fullName} tone="brand" size="lg" aria-hidden />
      ) : null}
      <Text tone="muted" className={cn("min-w-0 flex-1", !hasFace && "text-md")}>
        {sendNote(form.draft.kind, form.wedding.chosen?.status, lead)}
      </Text>
    </Row>
  );
}
