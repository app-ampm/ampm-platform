import { useState } from "react";
import { View } from "react-native";

import {
  useHotel,
  useHotelEnquiries,
  useHotelEnquiry,
  useMe,
  useWeddingDetails,
} from "@ampm/api-client";
import { Callout, QueryErrorState, Screen, ScreenHeader, Skeleton, useLayoutAt } from "@ampm/ui";

import { FormGate } from "@/components/form-gate";
import { PageColumns } from "@/components/page-columns";
import { UnsavedSheet } from "@/components/unsaved-sheet";
import { useHotelPagePermissions } from "@/features/hotels/hotel-actions";
import { usePlanNeeded } from "@/features/hotels/use-plan-needed";
import { useGoToSignIn } from "@/navigation/sign-in";
import { useBackTo } from "@/navigation/use-back-to";

import {
  knownRequest,
  requestHome,
  stateFromDraft,
  type RequestTarget,
} from "./assistance-request.form";
import { ASKING_CLOSED } from "./consultancy.format";
import type { RequestFormProps } from "./request-form.types";
import { RequestHelp } from "./request-help";
import { RequestHotels } from "./request-hotels";
import { RequestSend } from "./request-send";
import { RequestSideCard, WhatHappensNext } from "./request-side-card";
import { RequestStay } from "./request-stay";
import { useAssistanceRequest, type RequestStart } from "./use-assistance-request";

/** Why the last send failed: offline (the request is kept), or the API's refusal. */
function SendNotice({ form }: RequestFormProps) {
  if (form.isOffline) {
    return (
      <Callout kind="offline">
        Your enquiry hasn’t been sent. Send it again once you’re back online.
      </Callout>
    );
  }
  return form.errorText ? <Callout kind="danger" title={form.errorText} /> : null;
}

const ASK_HEADER = {
  title: "Ask about your dates",
  subtitle: "We speak to the hotels for you. Nothing is booked at this stage.",
};
const DEMO_HEADER = {
  title: "Tell us about your dates",
  subtitle: "The demo asks no hotel. Somebody at AMPM reads this and talks it over with you.",
};

function AskHeader({ form }: RequestFormProps) {
  const { target } = form.state;
  const back = useBackTo(requestHome(target));
  const [hotelId = ""] = target.kind === "hotels" ? target.hotelIds : [];
  const { data: hotel } = useHotel(hotelId);
  return (
    <ScreenHeader
      size="hero"
      {...(form.isDemo ? DEMO_HEADER : ASK_HEADER)}
      onBack={back}
      backLabel={hotel?.name ?? "Back"}
    />
  );
}

/** Which hotels, chosen on the page or already known; the list opens for a request with none. */
function useHotelChoice({ target }: RequestStart) {
  const [isChoosing, setIsChoosing] = useState(
    target.kind === "choose" || target.hotelIds.length === 0,
  );
  return { isChoosing, onAddHotels: isChoosing ? undefined : () => setIsChoosing(true) };
}

function AskPage({ start }: { readonly start: RequestStart }) {
  const isDesk = useLayoutAt("lg");
  const wedding = useWeddingDetails().data;
  const latest = useHotelEnquiries().items.find(({ status }) => status !== "draft");
  const form = useAssistanceRequest(start, knownRequest(wedding, latest));
  const { isChoosing, onAddHotels } = useHotelChoice(start);
  const side = <RequestSideCard form={form} onAddHotels={onAddHotels} />;
  return (
    <Screen
      width="wide"
      header={<AskHeader form={form} />}
      footer={isDesk ? undefined : <RequestSend form={form} />}
    >
      <SendNotice form={form} />
      {isDesk || isChoosing ? null : side}
      <PageColumns
        ratio={1.7}
        main={
          <View className="gap-7 lg:gap-9">
            {isChoosing ? <RequestHotels form={form} /> : null}
            <RequestStay form={form} isFirst={!isChoosing} />
            <RequestHelp form={form} />
            {isDesk ? null : <WhatHappensNext form={form} />}
          </View>
        }
        side={isDesk ? side : null}
      />
      <UnsavedSheet {...form.page} />
    </Screen>
  );
}

/** A saved draft, loaded and opened on the page to finish. */
function ResumeDraft({ draftId }: { readonly draftId: string }) {
  const back = useBackTo("/portal/requests");
  const enquiry = useHotelEnquiry(draftId);
  const goToSignIn = useGoToSignIn();
  if (enquiry.isSuccess) return <AskPage start={stateFromDraft(enquiry.data)} />;
  return (
    <Screen
      width="wide"
      header={<ScreenHeader size="hero" title="Ask about your dates" onBack={back} />}
    >
      {enquiry.isError ? (
        <QueryErrorState
          error={enquiry.error}
          onRetry={() => void enquiry.refetch()}
          onSignIn={goToSignIn}
          notFound={{ title: "Draft not found" }}
        />
      ) : (
        <Skeleton className="h-64 w-full" testID="request-loading" />
      )}
    </Screen>
  );
}

export interface AssistanceRequestStart {
  readonly target: RequestTarget;
  /** A saved draft to finish instead (CP-08 → CP-07). */
  readonly draftId?: string | undefined;
}

/**
 * CP-07 (AAsk): one page, filled in from what AMPM already knows, that asks about one
 * hotel or several, each its own enquiry, sent or saved for later; or, with no hotel yet, starts a chat
 * with the hotel team about a place. A client whose plan does not include asking is shown the plans
 * instead of a form they could not send. A form screen: a way back, which asks before what was entered is
 * lost, and no tab bar.
 */
export function AssistanceRequestScreen({ start }: { readonly start: AssistanceRequestStart }) {
  const isKnown = useMe().data !== undefined;
  const { canRequest } = useHotelPagePermissions();
  const planNeeded = usePlanNeeded(ASKING_CLOSED);
  return (
    <FormGate
      title="Ask about your dates"
      signInTitle="Sign in to ask about your dates"
      home={requestHome(start.target)}
      closed={isKnown && !canRequest ? planNeeded : undefined}
    >
      {start.draftId ? (
        <ResumeDraft draftId={start.draftId} />
      ) : (
        <AskPage start={{ target: start.target }} />
      )}
    </FormGate>
  );
}
