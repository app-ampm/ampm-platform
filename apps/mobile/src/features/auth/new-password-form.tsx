import { View } from "react-native";
import { useState } from "react";

import { isCommonPassword, MIN_PASSWORD_LENGTH, newPassword } from "@ampm/core";
import { Button, Icon, Input, Row, Stack, Text } from "@ampm/ui";

interface PasswordRuleProps {
  readonly isMet: boolean;
  /** What is still missing, then what was reached: "8 of 12 letters or numbers", "19 letters or numbers". */
  readonly label: string;
}

/** One rule, ticked as soon as what is typed meets it; the words change with the tick. */
function PasswordRule({ isMet, label }: PasswordRuleProps) {
  return (
    <Row gap={2.5} align="center">
      <View
        className={
          isMet
            ? "h-6 w-6 items-center justify-center rounded-full bg-highlight"
            : "h-6 w-6 rounded-full border-2 border-field-edge"
        }
      >
        {isMet ? <Icon name="check" size="sm" tone="onHighlight" /> : null}
      </View>
      <Text variant="bodySmall" weight="semibold" tone={isMet ? "primary" : "muted"}>
        {label}
      </Text>
    </Row>
  );
}

function PasswordRules({ password, again }: { readonly password: string; readonly again: string }) {
  const isLongEnough = password.length >= MIN_PASSWORD_LENGTH;
  const isEasy = isLongEnough && isCommonPassword(password);
  const isSame = password.length > 0 && password === again;
  return (
    <Stack gap={2.5} accessibilityLiveRegion="polite" testID="password-rules">
      <PasswordRule
        isMet={isLongEnough}
        label={
          isLongEnough
            ? `${password.length} letters or numbers`
            : `${password.length} of ${MIN_PASSWORD_LENGTH} letters or numbers`
        }
      />
      <PasswordRule
        isMet={isLongEnough && !isEasy}
        label={isEasy ? "Too easy to guess. Try three random words" : "Hard to guess"}
      />
      <PasswordRule
        isMet={isSame}
        label={isSame ? "Both are the same" : "Type it twice, the same"}
      />
    </Stack>
  );
}

interface NewPasswordFormProps {
  readonly onSubmit: (password: string) => void;
  readonly pending: boolean;
  readonly errorText: string | undefined;
  readonly cta: string;
}

/**
 * A new password, typed twice: when an account is set up, or after a reset. Its rules are ticked as they
 * are met, and the button waits for all of them.
 *
 *   <NewPasswordForm onSubmit={setPassword} pending={isPending} errorText={error} cta="Continue" />
 */
export function NewPasswordForm({ onSubmit, pending, errorText, cta }: NewPasswordFormProps) {
  const [password, setPassword] = useState("");
  const [again, setAgain] = useState("");
  const isReady = newPassword.safeParse(password).success && password === again;
  const submit = (): void => {
    if (isReady) onSubmit(password);
  };
  const secret = { size: "lg", secureTextEntry: true, autoCapitalize: "none" } as const;
  return (
    <Stack gap={4.5}>
      <Input
        {...secret}
        label="New password"
        value={password}
        onChangeText={setPassword}
        autoComplete="new-password"
        errorText={errorText}
      />
      <Input
        {...secret}
        label="Type it again"
        value={again}
        onChangeText={setAgain}
        autoComplete="new-password"
        onSubmitEditing={submit}
      />
      <PasswordRules password={password} again={again} />
      <Button fullWidth size="lg" loading={pending} disabled={!isReady} onPress={submit}>
        {cta}
      </Button>
    </Stack>
  );
}
