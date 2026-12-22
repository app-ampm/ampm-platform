import { useRouter } from "expo-router";
import { useState } from "react";

import { typedEmail } from "@ampm/core";
import { useForgotPassword } from "@ampm/api-client";
import { Button, Input, SignInLayout, Stack } from "@ampm/ui";

import { refusalText } from "./refusal-text";
import { STAFF_INPUT_ERRORS } from "./staff-input-errors";

interface RequestFormProps {
  readonly forgot: ReturnType<typeof useForgotPassword>;
  readonly email: string;
  readonly setEmail: (value: string) => void;
}

function RequestForm({ forgot, email, setEmail }: RequestFormProps) {
  // Sent as typed minus a phone keyboard's spaces, and shown that way (useAmpmSignIn does the same).
  const submit = (): void => {
    const sent = typedEmail(email);
    setEmail(sent);
    if (sent.length > 0) forgot.mutate({ email: sent });
  };
  return (
    <Stack gap={4.5}>
      <Input
        label="Work email"
        size="lg"
        value={email}
        onChangeText={setEmail}
        placeholder="e.g. name@ampmverse.com"
        keyboardType="email-address"
        autoCapitalize="none"
        autoComplete="email"
        errorText={refusalText(forgot.error, STAFF_INPUT_ERRORS.email)}
        onSubmitEditing={submit}
      />
      <Button
        fullWidth
        size="lg"
        loading={forgot.isPending}
        disabled={!email.trim()}
        onPress={submit}
      >
        Email me a link
      </Button>
    </Stack>
  );
}

/**
 * A forgotten staff password (`/forgot-password`, D-142): the work email gets a single-use link valid for
 * 60 minutes. The answer is the same whether or not the account exists. Signed out, no chrome.
 */
export function ForgotPasswordScreen() {
  const router = useRouter();
  const forgot = useForgotPassword();
  const [email, setEmail] = useState("");
  const isSent = forgot.isSuccess;
  return (
    <SignInLayout
      testID="forgot-password"
      audience="team"
      title={isSent ? "Look in your email" : "Forgot your password?"}
      subtitle={
        isSent
          ? `If an account exists for ${email}, we have emailed it a link to choose a new password. The link works once, for 60 minutes.`
          : "Type your work email and we’ll send you a link to choose a new one."
      }
      aside={
        <Button
          variant={isSent ? "primary" : "link"}
          size={isSent ? "lg" : "sm"}
          fullWidth={isSent}
          onPress={() => router.replace("/sign-in")}
        >
          Back to sign-in
        </Button>
      }
    >
      {isSent ? null : <RequestForm forgot={forgot} email={email} setEmail={setEmail} />}
    </SignInLayout>
  );
}
