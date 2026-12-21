import { useRouter } from "expo-router";

import { SIGN_IN_ERRORS } from "@ampm/core";
import { useResetPassword } from "@ampm/api-client";
import { Button, SignInLayout, Stack, Text } from "@ampm/ui";

import { MIN_PASSWORD_LENGTH, NewPasswordForm } from "./new-password-form";

function ResetForm({
  token,
  reset,
}: {
  readonly token: string;
  readonly reset: ReturnType<typeof useResetPassword>;
}) {
  const router = useRouter();
  const expired = reset.isError && reset.error.message === SIGN_IN_ERRORS.invalidResetLink;
  return (
    <Stack gap={4}>
      <NewPasswordForm
        onSubmit={(password) => reset.mutate({ token, password })}
        pending={reset.isPending}
        errorText={reset.isError ? reset.error.message : undefined}
        cta="Save my password"
      />
      <Text tone="muted">
        You’ll be signed out everywhere. Your authenticator app stays as it is.
      </Text>
      {expired ? (
        <Button variant="link" size="sm" onPress={() => router.replace("/forgot-password")}>
          Send me a new link
        </Button>
      ) : null}
    </Stack>
  );
}

/** The way on once the password is changed: it signs nobody in, so it leads back to the sign-in. */
function SignInAgain() {
  const router = useRouter();
  return (
    <Button fullWidth size="lg" onPress={() => router.replace("/sign-in")}>
      Go to sign-in
    </Button>
  );
}

const HEADINGS = {
  form: {
    title: "Choose a new password",
    subtitle: `At least ${MIN_PASSWORD_LENGTH} letters or numbers. Three random words work well.`,
  },
  done: {
    title: "Your password is changed",
    subtitle:
      "Every session was signed out. Sign in with the new password and your authenticator code.",
  },
  noToken: {
    title: "This link is incomplete",
    subtitle: "Open the link from your email again.",
  },
} as const;

/**
 * Choosing a new staff password from the emailed link (`/reset-password?token=…`, D-142). The link works
 * once, for 60 minutes; a reset signs out every session and keeps the authenticator. Signed out.
 *
 *   <ResetPasswordScreen token={token} />
 */
export function ResetPasswordScreen({ token }: { readonly token: string | undefined }) {
  const reset = useResetPassword();
  const step = !token ? "noToken" : reset.isSuccess ? "done" : "form";
  return (
    <SignInLayout testID="reset-password" audience="team" {...HEADINGS[step]}>
      {token && step === "form" ? <ResetForm token={token} reset={reset} /> : <SignInAgain />}
    </SignInLayout>
  );
}
