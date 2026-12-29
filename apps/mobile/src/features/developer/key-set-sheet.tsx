import { Button, Input, Sheet, Stack, Text } from "@ampm/ui";

import { CodeField } from "@/components/code-field";
import { CODE, TEST_MOBILE } from "./key-form";
import { KeyField } from "./key-field";
import { KEY_SETS } from "./keys.words";
import { useKeyForm, type KeyFormOptions } from "./use-key-form";

function KeySetForm(props: KeyFormOptions) {
  const { view, asksForCode } = props;
  const form = useKeyForm(props);
  const { trial } = KEY_SETS[view.set];
  return (
    <Stack gap={4}>
      <Text tone="muted">{trial}</Text>
      {view.parts.map((part) => (
        <KeyField key={part.name} set={view.set} part={part} form={form} />
      ))}
      {view.set === "sms" ? (
        <Input
          ref={form.fieldRef(TEST_MOBILE)}
          label="Mobile for the test message"
          required
          value={form.draft[TEST_MOBILE] ?? ""}
          onChangeText={(next) => form.set(TEST_MOBILE, next)}
          placeholder="e.g. +91 98000 00000"
          helpText="It gets one message with the code 123456"
          errorText={form.errors[TEST_MOBILE]}
          keyboardType="phone-pad"
          testID="developer-key-testMobile"
        />
      ) : null}
      {asksForCode ? (
        <CodeField
          fieldRef={form.fieldRef(CODE)}
          value={form.draft[CODE] ?? ""}
          onChange={(next) => form.set(CODE, next)}
          errorText={form.errors[CODE]}
        />
      ) : null}
      <Button fullWidth loading={form.isSaving} onPress={form.submit} testID="developer-keys-save">
        Try them and save
      </Button>
    </Stack>
  );
}

export interface KeySetSheetProps extends KeyFormOptions {
  readonly isOpen: boolean;
}

/**
 * Pastes a provider's keys (D-436). They are tried with the provider before they are saved; until then what is in use
 * stays in use. The form is made anew each time the sheet opens, so nothing that was pasted waits in it.
 *
 *   <KeySetSheet view={view} asksForCode isOpen={isOpen} close={close} />
 */
export function KeySetSheet({ isOpen, ...form }: KeySetSheetProps) {
  const { name, provider } = KEY_SETS[form.view.set];
  return (
    <Sheet
      open={isOpen}
      onClose={form.close}
      title={`${name}: ${provider}`}
      size="full"
      testID="developer-keys-sheet"
    >
      {isOpen ? <KeySetForm {...form} /> : null}
    </Sheet>
  );
}
