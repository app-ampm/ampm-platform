import type { ProviderKeyPart, ProviderKeySet } from "@ampm/core";
import { Input, Select, Toggle } from "@ampm/ui";

import { fieldWords, SMS_PROVIDERS } from "./keys.words";
import type { KeyForm } from "./use-key-form";

export interface KeyFieldProps {
  readonly set: ProviderKeySet;
  readonly part: ProviderKeyPart;
  readonly form: KeyForm;
}

/** What every kind of field takes. */
function fieldProps({ set, part: { name }, form }: KeyFieldProps) {
  const { label, help, isOptional = false } = fieldWords(set, name);
  return {
    label: isOptional ? `${label} (optional)` : label,
    required: !isOptional,
    helpText: help,
    errorText: form.errors[name],
    testID: `developer-key-${name}`,
  };
}

function SwitchField(props: KeyFieldProps) {
  const { form, part } = props;
  const { label, helpText, errorText, testID } = fieldProps(props);
  return (
    <Toggle
      label={label}
      description={errorText ?? helpText}
      value={form.draft[part.name] === "true"}
      onValueChange={(isOn) => form.set(part.name, String(isOn))}
      testID={testID}
    />
  );
}

function PickField(props: KeyFieldProps) {
  const { form, part } = props;
  return (
    <Select
      {...fieldProps(props)}
      value={form.draft[part.name] || null}
      options={SMS_PROVIDERS}
      onChange={(next) => form.set(part.name, next)}
      placeholder="Choose one"
    />
  );
}

function PastedField(props: KeyFieldProps) {
  const { set, form, part } = props;
  const { name, isSecret, shown } = part;
  const { placeholder = "Paste it here" } = fieldWords(set, name);
  return (
    <Input
      {...fieldProps(props)}
      ref={form.fieldRef(name)}
      value={form.draft[name] ?? ""}
      onChangeText={(next) => form.set(name, next)}
      placeholder={isSecret && shown !== null ? `Leave empty to keep ${shown}` : placeholder}
      secureTextEntry={isSecret}
      // A password manager must neither offer to keep a provider's key nor fill one in.
      autoComplete="off"
      autoCapitalize="none"
      autoCorrect={false}
      spellCheck={false}
    />
  );
}

/** One part of a provider's keys. A secret is covered as it is pasted, and an empty field keeps the one that is there. */
export function KeyField(props: KeyFieldProps) {
  const { kind } = fieldWords(props.set, props.part.name);
  if (kind === "switch") return <SwitchField {...props} />;
  return kind === "pick" ? <PickField {...props} /> : <PastedField {...props} />;
}
