import { useRouter } from "expo-router";

import { useHotelEnquiry } from "@ampm/api-client";
import {
  Button,
  Callout,
  Card,
  QueryErrorState,
  Screen,
  ScreenHeader,
  Skeleton,
  Row,
  Stack,
  Stepper,
} from "@ampm/ui";

import { useGoToSignIn } from "@/navigation/sign-in";

import {
  DEFAULT_SERVICES,
  REQUEST_STEPS,
  stateFromDraft,
  stepAfter,
  type AssistanceWizardState,
  type RequestTarget,
} from "./assistance-request.form";
import { EMPTY_REQUEST_DRAFT } from "./new-request.form";
import { BudgetFields, PartyFields, StayFields } from "./new-request-form";
import { RequestHotelsStep } from "./request-hotels-step";
import { RequestReviewStep } from "./request-review-step";
import { RequestServicesStep } from "./request-services-step";
import { useAssistanceRequest, type AssistanceWizard } from "./use-assistance-request";

/** Why the last send failed: offline (the request is kept), or the API's refusal. */
function SendNotice({ wizard }: { readonly wizard: AssistanceWizard }) {
  if (wizard.isOffline) {
    return (
      <Callout kind="offline">
        Your request has not been sent. Send it again once you are back online.
      </Callout>
    );
  }
  return wizard.errorText ? <Callout kind="danger" title={wizard.errorText} /> : null;
}

function StepBody({ wizard }: { readonly wizard: AssistanceWizard }) {
  if (wizard.step === 0) return <RequestHotelsStep wizard={wizard} />;
  if (wizard.step === 2) return <RequestServicesStep wizard={wizard} />;
  if (wizard.step === 3) return <RequestReviewStep wizard={wizard} />;
  return (
    <Stack gap={4}>
      <StayFields form={wizard} />
      <PartyFields form={wizard} />
      <BudgetFields form={wizard} />
    </Stack>
  );
}

/** Back and Next (Send on the review), and Save draft while the request names hotels. */
function StepActions({ wizard }: { readonly wizard: AssistanceWizard }) {
  const { step } = wizard;
  const isReview = step === 3;
  const canSave = wizard.state.target.kind === "hotels" && step > 0;
  const sendLabel = wizard.state.target.kind === "choose" ? "Start the chat" : "Send request";
  return (
    <Row gap={3} wrap justify="end">
      {step > 0 ? (
        <Button variant="secondary" onPress={() => wizard.goTo(stepAfter(step, -1))}>
          Back
        </Button>
      ) : null}
      {canSave ? (
        <Button
          variant="ghost"
          onPress={wizard.saveDraft}
          loading={wizard.isSaving}
          disabled={!isReview && !wizard.canContinue}
          testID="request-save-draft"
        >
          Save draft
        </Button>
      ) : null}
      <Button
        onPress={isReview ? wizard.send : () => wizard.goTo(stepAfter(step, 1))}
        disabled={!wizard.canContinue}
        loading={isReview && wizard.isSending}
        testID="request-next"
      >
        {isReview ? sendLabel : "Next"}
      </Button>
    </Row>
  );
}

function AssistanceWizardView({ initial }: { readonly initial: AssistanceWizardState }) {
  const wizard = useAssistanceRequest(initial);
  return (
    <Stack gap={4}>
      <Stepper steps={REQUEST_STEPS} current={wizard.step} testID="request-steps" />
      <SendNotice wizard={wizard} />
      <Card padding="lg">
        <Stack gap={6}>
          <StepBody wizard={wizard} />
          <StepActions wizard={wizard} />
        </Stack>
      </Card>
    </Stack>
  );
}

/** A saved draft, loaded and handed to the wizard to finish. */
function ResumeDraft({ draftId }: { readonly draftId: string }) {
  const enquiry = useHotelEnquiry(draftId);
  const goToSignIn = useGoToSignIn();
  if (enquiry.isPending) return <Skeleton className="h-48 w-full rounded-lg" />;
  if (enquiry.isError) {
    return (
      <QueryErrorState
        error={enquiry.error}
        onRetry={() => void enquiry.refetch()}
        onSignIn={goToSignIn}
        notFound={{ title: "Draft not found" }}
      />
    );
  }
  return <AssistanceWizardView initial={stateFromDraft(enquiry.data)} />;
}

export interface AssistanceRequestStart {
  readonly target: RequestTarget;
  /** A saved draft to finish instead (CP-08 → CP-07). */
  readonly draftId?: string | undefined;
}

/**
 * CP-07 in full (W5 slice 5c, D-227): a four-step wizard (hotels, dates and party, services, review)
 * for one or more hotels, each its own request, sent or saved as a draft; or, with no hotel yet, a chat
 * with the Hotel team about a destination. A form screen: a back button, no tab bar.
 */
export function AssistanceRequestScreen({ start }: { readonly start: AssistanceRequestStart }) {
  const router = useRouter();
  const initial = { target: start.target, services: DEFAULT_SERVICES, draft: EMPTY_REQUEST_DRAFT };
  return (
    <Screen
      width="content"
      header={
        <ScreenHeader
          title="Request hotel assistance"
          subtitle="Tell us the hotels, your dates and what you need; our hotel team takes it from there."
          onBack={() => router.back()}
        />
      }
    >
      {start.draftId ? (
        <ResumeDraft draftId={start.draftId} />
      ) : (
        <AssistanceWizardView initial={initial} />
      )}
    </Screen>
  );
}
