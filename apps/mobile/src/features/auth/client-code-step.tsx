import { formatCountdown, indianPhone, spokenCountdown } from "@ampm/core";
import { Button, Card, OtpInput, Row, Stack, Text, useSignInLayoutMode } from "@ampm/ui";
import type { ReactNode } from "react";

import type { CodeDelivery, CodeStep, SentCode } from "./client-code-step.types";
import { InlineAlert } from "./inline-alert";
import { useResendCountdown } from "./use-resend-countdown";

const CODE_LENGTH = 6;

/** "+91 98765 43210" for an Indian mobile; any other number as it was normalised. */
export function displayMobile(phone: string): string {
  const parsed = indianPhone.safeParse(phone);
  if (!parsed.success) return phone.trim();
  const match = /^\+91(\d{5})(\d{5})$/.exec(parsed.data);
  return match ? `+91 ${match[1]} ${match[2]}` : parsed.data;
}

/** "5 minutes", "1 minute", or seconds under a minute. */
function expiryLabel(seconds: number): string {
  if (seconds < 60) return `${seconds} seconds`;
  const minutes = Math.round(seconds / 60);
  return minutes === 1 ? "1 minute" : `${minutes} minutes`;
}

/** Why the code is on screen: the demo sends no SMS; production's isn't live. */
function shownCodeCaption(delivery: CodeDelivery): string {
  return delivery === "screen"
    ? "Demo only: no SMS is sent."
    : "Sent by SMS too, and shown here while SMS delivery isn’t live yet.";
}

export interface ClientCodeStepProps {
  readonly step: CodeStep;
  readonly sent: SentCode;
  /** By SMS (AMPM's own sign-in) or only on screen (the dev demo): it picks the wording. */
  readonly delivery: CodeDelivery;
  /** Where the code went, as shown: "+91 98765 43210", or the activation's "+91 ••••• •3210". */
  readonly destination: string;
  /** The same, as a screen reader should say it, when the shown form reads badly (masked digits). */
  readonly spokenDestination?: string | undefined;
  /** The gold action; "Verify" unless given. */
  readonly verifyLabel?: string | undefined;
  /** Between the code and the gold action: "Remember this device". */
  readonly children?: ReactNode;
}

interface ShownCodeProps {
  readonly step: CodeStep;
  readonly code: string;
  readonly caption: string;
}

/** The code itself, large and spaced, with a tap to fill it in: the stand-in for the SMS. */
function ShownCode({ step, code, caption }: ShownCodeProps) {
  return (
    <Card tone="flat" padding="sm" testID="shown-code">
      <Stack gap={2}>
        <Text variant="label">Your one-time code</Text>
        <Row gap={3} align="center" justify="between" wrap>
          <Text
            variant="data"
            tone="primary"
            className="text-3xl tracking-widest"
            accessibilityLabel={code.split("").join(" ")}
          >
            {code}
          </Text>
          <Button
            variant="secondary"
            size="sm"
            disabled={step.code === code || step.verifying}
            onPress={() => step.setCode(code)}
          >
            Use this code
          </Button>
        </Row>
        <Text variant="bodySmall" tone="muted">
          {caption}
        </Text>
      </Stack>
    </Card>
  );
}

type DestinationProps = Pick<
  ClientCodeStepProps,
  "step" | "delivery" | "destination" | "spokenDestination"
>;

/** The number the code went to and, when it can change, the way back to change it. */
function Destination({ step, delivery, destination, spokenDestination }: DestinationProps) {
  const spoken =
    delivery === "sms" ? `Code sent to ${spokenDestination ?? destination}` : undefined;
  return (
    <Row gap={2} align="center" justify="between">
      <Text
        weight="bold"
        className="shrink text-lg tabular-nums"
        {...(spoken ? { accessibilityLabel: spoken } : {})}
      >
        {destination}
      </Text>
      {step.change ? (
        <Button
          variant="link"
          size="sm"
          disabled={step.verifying}
          accessibilityLabel="Change the number"
          onPress={step.change}
        >
          Change
        </Button>
      ) : null}
    </Row>
  );
}

/** "Resend", held back with its countdown until the API would take another request. */
function ResendButton({ step, sent }: { readonly step: CodeStep; readonly sent: SentCode }) {
  const left = useResendCountdown(sent);
  const waiting = left > 0;
  return (
    <Button
      variant="link"
      size="sm"
      loading={step.sending}
      disabled={waiting || step.verifying}
      onPress={step.resend}
      accessibilityLabel={
        waiting ? `Send a new code in ${spokenCountdown(left)}` : "Send a new code"
      }
    >
      {waiting ? `Resend ${formatCountdown(left)}` : "Resend"}
    </Button>
  );
}

/** Under the cells: how long the code lasts, and a fresh one; why a fresh one was refused under it. */
function CodeFoot({ step, sent }: { readonly step: CodeStep; readonly sent: SentCode }) {
  return (
    <Stack>
      <Row gap={2} align="center" justify="between">
        <Text variant="caption" tone="muted" className="shrink">
          {`It lasts ${expiryLabel(sent.expiresInSeconds)}.`}
        </Text>
        <ResendButton step={step} sent={sent} />
      </Row>
      <InlineAlert text={step.sendError} />
    </Stack>
  );
}

/**
 * The code step after a code was sent, for the dev demo, AMPM's own client sign-in and a client's
 * activation alike: the number it went to, with Change when the number can change; the code itself when
 * there is one to show (the demo's, or production's while SMS delivery is not live, D-147); the six
 * cells; "Resend" once the wait the API asked for is over; Verify. The page's title and the line under it
 * ask for the code, so the cells keep their label for screen readers. A full code verifies at once,
 * whether typed, filled in from an SMS or by "Use this code".
 *
 *   <ClientCodeStep step={signIn} sent={sent} delivery="sms" destination="+91 98765 43210" />
 */
export function ClientCodeStep(props: ClientCodeStepProps) {
  const { step, sent, delivery, verifyLabel = "Verify", children } = props;
  const mode = useSignInLayoutMode();
  const shown = sent.screenCode;
  return (
    <Stack gap={4} testID="client-code-step">
      <Destination {...props} />
      {shown ? <ShownCode step={step} code={shown} caption={shownCodeCaption(delivery)} /> : null}
      <Stack gap={1}>
        <OtpInput
          hideLabel
          look={mode === "phone" ? "boxes" : "field"}
          value={step.code}
          onChangeText={step.setCode}
          onComplete={step.confirm}
          errorText={step.codeError}
          // An SMS code fills in from the keyboard's suggestion once the field has focus.
          autoFocus={delivery === "sms"}
        />
        <CodeFoot step={step} sent={sent} />
      </Stack>
      {children}
      <Button
        fullWidth
        size="lg"
        loading={step.verifying}
        disabled={step.code.length !== CODE_LENGTH}
        onPress={() => step.confirm(step.code)}
      >
        {verifyLabel}
      </Button>
    </Stack>
  );
}
