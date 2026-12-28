import type { ComponentRef, Ref } from "react";
import type { TextInput } from "react-native";

import { OtpInput } from "@ampm/ui";

import type { CodeAgain } from "./use-code-again";

export interface CodeFieldProps {
  readonly value: string;
  readonly onChange: (code: string) => void;
  readonly errorText: string | undefined;
  readonly fieldRef?: Ref<ComponentRef<typeof TextInput>> | undefined;
}

/** The six digits of the authenticator app, asked for before a key changes or a version goes anywhere. */
export function CodeField({ value, onChange, errorText, fieldRef }: CodeFieldProps) {
  return (
    <OtpInput
      ref={fieldRef}
      label="Code from your authenticator app"
      helpText="The same app you sign in with"
      value={value}
      onChangeText={onChange}
      errorText={errorText}
      testID="developer-code"
    />
  );
}

/** The same for a question with `useCodeAgain`; nothing where this sign-in has no code. */
export function CodeAgainField({ again }: { readonly again: CodeAgain }) {
  if (!again.isAsked) return null;
  return <CodeField value={again.code} onChange={again.type} errorText={again.error} />;
}
