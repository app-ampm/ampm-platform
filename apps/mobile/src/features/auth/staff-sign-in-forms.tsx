import { useState, type ReactNode } from "react";

import { Button, Input, OtpInput, Stack, Text } from "@ampm/ui";

const TOTP_LENGTH = 6;
/** The shortest spare code: ten characters, with or without its dash. */
const MIN_SPARE_CODE_LENGTH = 10;

interface FormState {
  readonly pending: boolean;
  readonly errorText: string | undefined;
}

interface CredentialsFormProps extends FormState {
  readonly email: string;
  readonly setEmail: (value: string) => void;
  readonly onSubmit: (password: string) => void;
  /** Under the button: a forgotten password, the clients' sign-in. */
  readonly links: ReactNode;
}

/** The work email and password: the first step of a staff sign-in. */
export function CredentialsForm(props: CredentialsFormProps) {
  const { email, setEmail, onSubmit, pending, errorText, links } = props;
  const [password, setPassword] = useState("");
  const submit = (): void => {
    onSubmit(password);
  };
  const ready = email.trim().length > 0 && password.length > 0;
  return (
    <Stack gap={5}>
      <Input
        label="Work email"
        size="lg"
        value={email}
        onChangeText={setEmail}
        placeholder="e.g. name@ampmverse.com"
        keyboardType="email-address"
        autoCapitalize="none"
        autoComplete="email"
      />
      <Input
        label="Password"
        size="lg"
        value={password}
        onChangeText={setPassword}
        secureTextEntry
        autoCapitalize="none"
        autoComplete="current-password"
        errorText={errorText}
        onSubmitEditing={submit}
      />
      <Button fullWidth size="lg" loading={pending} disabled={!ready} onPress={submit}>
        Continue
      </Button>
      <Text variant="bodySmall">Next, we’ll ask for the code from your authenticator app.</Text>
      {links}
    </Stack>
  );
}

interface CodeFormProps extends FormState {
  readonly cta: string;
  readonly onSubmit: (code: string) => void;
  /** Offers a spare code instead, when given (a sign-in; not while the phone is being added). */
  readonly onUseSpareCode?: (() => void) | undefined;
}

/** The six-digit authenticator code. The page asks for it, so the cells are named for screen readers only. */
export function CodeForm({ cta, onSubmit, pending, errorText, onUseSpareCode }: CodeFormProps) {
  const [code, setCode] = useState("");
  return (
    <Stack gap={5}>
      <OtpInput
        label="Authenticator code"
        hideLabel
        length={TOTP_LENGTH}
        value={code}
        onChangeText={setCode}
        errorText={errorText}
        disabled={pending}
        onComplete={onSubmit}
      />
      <Button
        fullWidth
        size="lg"
        loading={pending}
        disabled={code.length < TOTP_LENGTH}
        onPress={() => {
          onSubmit(code);
        }}
      >
        {cta}
      </Button>
      <Text variant="bodySmall">
        The numbers change every 30 seconds. If one doesn’t work, wait for the next.
      </Text>
      {onUseSpareCode ? (
        <Button variant="link" size="sm" className="self-start" onPress={onUseSpareCode}>
          I don’t have my phone
        </Button>
      ) : null}
    </Stack>
  );
}

interface SpareCodeFormProps extends FormState {
  readonly onSubmit: (code: string) => void;
  readonly onBack: () => void;
}

/** One of the spare codes saved when the phone was added, in place of the authenticator code. */
export function SpareCodeForm({ onSubmit, onBack, pending, errorText }: SpareCodeFormProps) {
  const [code, setCode] = useState("");
  const submit = (): void => {
    onSubmit(code.trim());
  };
  return (
    <Stack gap={5}>
      <Input
        label="Spare code"
        size="lg"
        value={code}
        onChangeText={setCode}
        placeholder="e.g. ABCDE-23456"
        autoCapitalize="characters"
        autoComplete="off"
        errorText={errorText}
        onSubmitEditing={submit}
      />
      <Button
        fullWidth
        size="lg"
        loading={pending}
        disabled={code.trim().length < MIN_SPARE_CODE_LENGTH}
        onPress={submit}
      >
        Sign in
      </Button>
      <Button variant="link" size="sm" className="self-start" onPress={onBack}>
        Use my authenticator app instead
      </Button>
    </Stack>
  );
}
