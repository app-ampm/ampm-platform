import { useAcceptServiceAgreement } from "@ampm/api-client";
import {
  clientAmount,
  type ServiceAgreementClientView,
  type ServiceFeeStructure,
} from "@ampm/core";
import { Button, Callout, Checkbox, MoneyText, Stack, StatusChip, Text, useToast } from "@ampm/ui";

import { Panel } from "@/components/panel";
import { useWeddingStops } from "@/features/own-weddings/use-wedding-stops";
import type { WeddingStop } from "@/features/own-weddings/wedding-stop";
import { useKeptFlag } from "@/lib/kept-state";

import { agreementBadge } from "./consultancy.format";

const FEE_STRUCTURE: Record<ServiceFeeStructure, string> = {
  fixed: "Fixed fee",
  percentage: "Percentage fee",
  milestones: "Paid in milestones",
};

/** The API's words for a refused accept (they say why), else the fallback. */
function reason(error: unknown, fallback: string): string {
  return error instanceof Error && error.message.length > 0 ? error.message : fallback;
}

/**
 * Accepting a `sent` agreement (feature 10.2: "client accepts in-app, terms checkbox"): the client ticks
 * that they agree to the scope, fee and terms before the button does anything, and that tick is the
 * explicit consent the API records (`termsAccepted`, security.md). The button is midnight: the page's one
 * gold action stays the proposal's.
 */
function AcceptAgreement({ agreement }: { readonly agreement: ServiceAgreementClientView }) {
  const toast = useToast();
  const accept = useAcceptServiceAgreement(agreement.id);
  const [agreed, setAgreed] = useKeptFlag(`agreement-${agreement.id}`);
  const terms = agreement.termsVersion ? ` (terms ${agreement.termsVersion})` : "";
  const onAccept = (): void =>
    accept.mutate(
      { termsAccepted: true },
      {
        onError: (error) =>
          toast.show({
            title: reason(error, "We couldn’t record that. Try again."),
            tone: "danger",
          }),
      },
    );
  return (
    <Stack gap={3}>
      <Checkbox
        checked={agreed}
        onCheckedChange={setAgreed}
        label={`I agree to this work, the fee and AMPM’s terms${terms}`}
        disabled={accept.isPending}
        testID="agreement-terms"
      />
      <Button
        variant="ink"
        fullWidth
        disabled={!agreed}
        loading={accept.isPending}
        onPress={onAccept}
      >
        Accept agreement
      </Button>
    </Stack>
  );
}

interface AgreementActionProps {
  readonly agreement: ServiceAgreementClientView;
  /** Why it cannot be accepted yet: the wedding it is for is on hold (D-307). */
  readonly stop: WeddingStop | null;
}

/** What the client can do with the agreement, or where it stands once accepted. */
function AgreementAction({ agreement, stop }: AgreementActionProps) {
  if (agreement.status === "sent" && stop)
    return <Text tone="muted">{`${stop.title}, so this can’t be accepted just now.`}</Text>;
  if (agreement.status === "sent") return <AcceptAgreement agreement={agreement} />;
  if (agreement.status === "accepted")
    return (
      <Callout kind="awaiting-confirmation" title="You accepted it. We’ll start it shortly." />
    );
  if (agreement.status === "active") return <Callout kind="success" title="We’re working on it." />;
  return null;
}

/** The work AMPM would do for a fee: what it is, what it costs, and what the client can do with it. */
export function ClientAgreementCard({
  agreement,
}: {
  readonly agreement: ServiceAgreementClientView;
}) {
  const stopOf = useWeddingStops();
  const stop = agreement.projectId ? stopOf(agreement.projectId) : null;
  const badge =
    agreement.status === "sent" && stop
      ? ({ label: stop.chip, tone: "neutral" } as const)
      : agreementBadge[agreement.status];
  return (
    <Panel
      title={agreement.serviceName}
      trailing={<StatusChip label={badge.label} tone={badge.tone} />}
      testID={`client-agreement-${agreement.id}`}
    >
      <Stack gap={3.5}>
        <Text>{agreement.scopeText}</Text>
        <Stack gap={1}>
          <Text weight="bold" tone="muted" className="text-md">
            {FEE_STRUCTURE[agreement.feeStructure]}
          </Text>
          <MoneyText
            amount={clientAmount(agreement.fee.minor, agreement.fee.currency)}
            variant="title"
            className="text-3xl"
          />
        </Stack>
        <AgreementAction agreement={agreement} stop={stop} />
      </Stack>
    </Panel>
  );
}
