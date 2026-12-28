import {
  Avatar,
  Button,
  Icon,
  Row,
  SignInLayout,
  Stack,
  Text,
  useSignInLayoutMode,
} from "@ampm/ui";

import { AccessHelpLink } from "./access-help-link";
import type { Phase, StaffSignIn } from "./staff-sign-in.types";
import { CodeForm, CredentialsForm, SpareCodeForm } from "./staff-sign-in-forms";

const HEADINGS: Record<Phase["kind"], { readonly title: string; readonly subtitle: string }> = {
  credentials: {
    title: "Good to see you",
    subtitle: "For the AMPM team. Clients sign in with their mobile or email.",
  },
  totpCode: {
    title: "Now the code",
    subtitle: "Open your authenticator app and type the six numbers under AMPM.",
  },
  recoveryCode: {
    title: "Use a spare code",
    subtitle: "Type one of the spare codes you saved when you set up AMPM. Each one works once.",
  },
};

/** The first step's two ways on: a forgotten password, and across to the clients' sign-in. */
function CredentialsLinks({
  onForgot,
  onClientSignIn,
}: Pick<StaffSignInScreenProps, "onForgot" | "onClientSignIn">) {
  return (
    <Row justify="between" wrap>
      <Button variant="link" size="sm" onPress={onForgot}>
        Forgot your password?
      </Button>
      <Button
        variant="link"
        size="sm"
        accessibilityHint="Sign in with your mobile and a one-time code"
        onPress={onClientSignIn}
      >
        Client sign-in
      </Button>
    </Row>
  );
}

/** Whose code it is, once the password was right. */
function PasswordAccepted({ email }: { readonly email: string }) {
  return (
    <Row gap={3} align="center" testID="password-accepted">
      <Avatar name={email} size="md" />
      <Stack className="flex-1">
        <Text weight="bold" numberOfLines={1}>
          {email}
        </Text>
        <Row gap={1} align="center">
          <Icon name="check" size="sm" tone="muted" />
          <Text variant="bodySmall" tone="muted">
            Password accepted
          </Text>
        </Row>
      </Stack>
    </Row>
  );
}

function PhaseForm({ session, ...links }: StaffSignInScreenProps) {
  const { phase, pending, error } = session;
  switch (phase.kind) {
    case "credentials":
      return (
        <CredentialsForm
          email={session.email}
          setEmail={session.setEmail}
          onSubmit={session.signIn}
          pending={pending}
          errorText={error}
          links={<CredentialsLinks {...links} />}
        />
      );
    case "totpCode":
      return (
        <CodeForm
          cta="Sign in"
          onSubmit={session.submitChallenge}
          pending={pending}
          errorText={error}
          onUseSpareCode={session.toggleRecoveryCode}
        />
      );
    case "recoveryCode":
      return (
        <SpareCodeForm
          onSubmit={session.submitRecoveryCode}
          onBack={session.toggleRecoveryCode}
          pending={pending}
          errorText={error}
        />
      );
  }
}

interface StaffSignInScreenProps {
  readonly session: StaffSignIn;
  /** "Forgot your password?" on the first step. */
  readonly onForgot: () => void;
  /** Back to the clients' sign-in, from the first step. */
  readonly onClientSignIn: () => void;
}

/**
 * The staff sign-in (AMPM's own, D-142): the work email and password, then the authenticator code or a
 * spare code. Clients sign in with a code through a page of their own.
 *
 *   <StaffSignInScreen session={useAmpmSignIn()} onForgot={…} onClientSignIn={…} />
 */
export function StaffSignInScreen(props: StaffSignInScreenProps) {
  const { session } = props;
  const mode = useSignInLayoutMode();
  const { kind } = session.phase;
  const isPhoneCode = mode === "phone" && kind === "totpCode";
  return (
    <SignInLayout
      testID="sign-in"
      audience="team"
      {...HEADINGS[kind]}
      {...(isPhoneCode ? { title: "Now the code from your authenticator app" } : {})}
      steps={kind === "credentials" ? undefined : <PasswordAccepted email={session.email} />}
      aside={
        <AccessHelpLink
          label={kind === "credentials" ? "Need access? Contact AMPM" : "No code? Contact AMPM"}
          className="self-center"
        />
      }
    >
      <PhaseForm {...props} />
    </SignInLayout>
  );
}
