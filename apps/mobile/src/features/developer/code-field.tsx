import type { ComponentRef, Ref } from "react";
import type { TextInput } from "react-native";

import { OtpInput } from "@ampm/ui";

export interface CodeFieldProps {
  readonly value: string;
  readonly onChange: (code: string) => void;
  readonly errorText: string | undefined;
  readonly fieldRef?: Ref<ComponentRef<typeof TextInput>> | undefined;
}

/** The six digits of the authenticator app, asked for before any key changes. */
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
