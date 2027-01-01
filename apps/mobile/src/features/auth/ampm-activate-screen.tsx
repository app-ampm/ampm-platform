import { useRouter } from "expo-router";
import type { ReactNode } from "react";

import { ACTIVATION_ERRORS, SIGN_IN_ERRORS, type InvitationPreview } from "@ampm/core";
import { isUnanswered, useInvitationPreview } from "@ampm/api-client";
import { Button, QueryErrorState, SignInLayout, Stack, Stepper, Text, useAnnounce } from "@ampm/ui";

import { useAreaAhead } from "@/areas/use-area-ahead";

import { EnrollForm, SpareCodesForm } from "./authenticator-forms";
import { ClientCodeStep } from "./client-code-step";
import { codeWords } from "./code-words";
import { InlineAlert } from "./inline-alert";
import { NewPasswordForm } from "./new-password-form";
import { useAmpmActivation, type AmpmActivation } from "./use-ampm-activation";
import { useAmpmClientActivation, type AmpmClientActivation } from "./use-ampm-client-activation";

interface NoticeProps {
  readonly text: string;
  readonly action?: ReactNode;
  /** Spoken as it appears, when it answers something the person just did. */
  readonly isAlert?: boolean;
}

/** A short notice in place of the form, with an optional way on. */
function Notice({ text, action, isAlert = false }: NoticeProps) {
  useAnnounce(text, isAlert);
  return (
    <Stack gap={4}>
      <Text
        variant="body"
        accessibilityRole={isAlert ? "alert" : undefined}
        accessibilityLiveRegion={isAlert ? "polite" : undefined}
      >
        {text}
      </Text>
      {action}
    </Stack>
  );
}

function SignInLink() {
  const router = useRouter();
  return (
    <Button fullWidth size="lg" onPress={() => router.replace("/sign-in")}>
      Go to sign-in
    </Button>
  );
}

/** The refusal behind a failed invitation, in words for the person holding the link. */
function previewFailure(message: string | undefined, isAlert = false) {
  if (message === ACTIVATION_ERRORS.alreadyActive) {
    return (
      <Notice
        text="This account is already active. Sign in instead."
        action={<SignInLink />}
        isAlert={isAlert}
      />
    );
  }
  return (
    <Notice
      text="This invitation is invalid or has expired. Ask AMPM to send you a new one. If you’ve activated your account already, sign in."
      action={<SignInLink />}
      isAlert={isAlert}
    />
  );
}

interface StepsProps {
  readonly token: string;
  readonly invitation: InvitationPreview;
}

type StaffStep = AmpmActivation["phase"]["kind"];

const STAFF_STEPS = [
  { key: "password", label: "Password" },
  { key: "enrol", label: "Phone" },
  { key: "recoveryCodes", label: "Spare codes" },
] as const satisfies readonly { readonly key: StaffStep; readonly label: string }[];

/** Each step's title, and what to do on it. */
function staffHeading(step: StaffStep, invitation: InvitationPreview) {
  switch (step) {
    case "password":
      return {
        title: "Choose a password",
        subtitle: `Welcome, ${invitation.name}. This one is for ${invitation.email}. Three random words work well.`,
      };
    case "enrol":
      return {
        title: "Add AMPM to your phone",
        subtitle: "Scan this with an authenticator app, then type the six numbers it shows.",
      };
    case "recoveryCodes":
      return {
        title: "Keep your spare codes",
        subtitle:
          "Each one signs you in once if you lose your phone. Save them somewhere safe, such as a password manager: they won’t be shown again.",
      };
  }
}

function StaffStepForm({ activation }: { readonly activation: AmpmActivation }) {
  const { phase, pending, error } = activation;
  switch (phase.kind) {
    case "password":
      return (
        <NewPasswordForm
          onSubmit={activation.setPassword}
          pending={pending}
          errorText={error}
          cta="Continue"
        />
      );
    case "enrol":
      return (
        <EnrollForm
          secret={phase.secret}
          otpauthUri={phase.otpauthUri}
          onSubmit={activation.confirmCode}
          pending={pending}
          errorText={error}
        />
      );
    case "recoveryCodes":
      return <SpareCodesForm codes={phase.codes} onDone={activation.finish} />;
  }
}

/** A staff invitation (D-142): the password, the authenticator, then the spare codes. */
function StaffActivation({ token, invitation }: StepsProps) {
  const activation = useAmpmActivation(token);
  useAreaAhead("staff");
  const step = activation.phase.kind;
  return (
    <SignInLayout
      testID="activate"
      audience="team"
      {...staffHeading(step, invitation)}
      above={
        <Stepper
          orientation="inline"
          steps={STAFF_STEPS}
          current={STAFF_STEPS.findIndex((one) => one.key === step)}
        />
      }
    >
      <StaffStepForm activation={activation} />
    </SignInLayout>
  );
}

/** "+91 ••••• •3210" as a screen reader should say it: "your mobile number ending in 3210". */
function spokenMaskedPhone(masked: string): string | undefined {
  const tail = /(\d+)\s*$/.exec(masked)?.[1];
  return tail ? `your mobile number ending in ${tail}` : undefined;
}

interface ClientStepProps {
  readonly activation: AmpmClientActivation;
  /** The invitation's email: whose code it is where no mobile is on file. */
  readonly email: string;
}

/** What the client sees at each step: a refusal, the one gold action that sends the code, or the code. */
function ClientStep({ activation, email }: ClientStepProps) {
  const { refusal, sent } = activation;
  if (refusal === SIGN_IN_ERRORS.noMobileOnFile || refusal === SIGN_IN_ERRORS.mobileInUse) {
    return <Notice text={refusal} isAlert />;
  }
  if (refusal) return previewFailure(refusal, true);
  if (!sent) {
    return (
      <Stack gap={4}>
        <Button fullWidth size="lg" loading={activation.sending} onPress={activation.sendCode}>
          Send me a code
        </Button>
        <InlineAlert text={activation.sendError} />
      </Stack>
    );
  }
  return (
    <ClientCodeStep
      step={activation}
      sent={sent}
      delivery="sent"
      destination={sent.maskedPhone ?? email}
      spokenDestination={sent.maskedPhone ? spokenMaskedPhone(sent.maskedPhone) : undefined}
      verifyLabel="Open my account"
    />
  );
}

/**
 * A client invitation (D-147): a code to the mobile and the email AMPM has on file, then the code step, after which
 * the account is active and the session starts; no password, no authenticator, no spare codes.
 */
function ClientActivation({ token, invitation }: StepsProps) {
  const activation = useAmpmClientActivation(token);
  useAreaAhead("client");
  return (
    <SignInLayout
      testID="activate"
      audience="client"
      title={`Welcome, ${invitation.name}`}
      subtitle={
        activation.sent
          ? codeWords(activation.sent.by)
          : "Your account is ready. We’ll send a code to the mobile number and email AMPM has for you, and you’re in."
      }
    >
      <ClientStep activation={activation} email={invitation.email} />
    </SignInLayout>
  );
}

/** The page while the invitation is read, or when its link leads nowhere. */
function NoticePage({ children }: { readonly children: ReactNode }) {
  return (
    <SignInLayout testID="activate" audience="client" title="Your invitation">
      {children}
    </SignInLayout>
  );
}

/**
 * Account activation with AMPM's own sign-in (`EXPO_PUBLIC_IDENTITY_PROVIDER=ampm`), where the
 * invitation's link lands (`/activate?token=…`). Staff (D-142) choose a password, add the authenticator
 * from the QR code, confirm it with its first code and save the spare codes. A client (D-147) has a
 * code sent to the mobile and the email AMPM has on file and enters it. Only then is the account active. The sign-in
 * page's arrangement, signed out and outside both chromes.
 *
 *   <AmpmActivateScreen inviteToken={token} />
 */
export function AmpmActivateScreen({ inviteToken }: { readonly inviteToken: string | undefined }) {
  const preview = useInvitationPreview(inviteToken);
  if (!inviteToken) {
    return (
      <NoticePage>
        <Notice
          text="This page opens from the link in your invitation. Open that link again, or ask AMPM for a new one. If you’ve activated your account already, sign in."
          action={<SignInLink />}
        />
      </NoticePage>
    );
  }
  if (preview.isPending) {
    return (
      <NoticePage>
        <Notice text="Checking your invitation…" />
      </NoticePage>
    );
  }
  if (preview.isError) {
    const { error, refetch } = preview;
    return (
      <NoticePage>
        {isUnanswered(error) ? (
          <QueryErrorState error={error} onRetry={() => void refetch()} />
        ) : (
          previewFailure(error.message)
        )}
      </NoticePage>
    );
  }
  const Activation = preview.data.userType === "client" ? ClientActivation : StaffActivation;
  return <Activation token={inviteToken} invitation={preview.data} />;
}
