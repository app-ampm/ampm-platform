import { useState } from "react";

import {
  useHotel,
  useHotelEnquiries,
  useHotelEnquiry,
  useMe,
  useWeddingDetails,
} from "@ampm/api-client";
import {
  Callout,
  Columns,
  Icon,
  QueryErrorState,
  Row,
  Screen,
  ScreenHeader,
  Skeleton,
  Stack,
  Text,
} from "@ampm/ui";

import { BackLink } from "@/components/back-link";
import { FormGate } from "@/components/form-gate";
import { UnsavedSheet } from "@/components/unsaved-sheet";
import { useHotelPagePermissions } from "@/features/hotels/hotel-actions";
import { usePlanNeeded } from "@/features/hotels/use-plan-needed";
import { useGoToSignIn } from "@/navigation/sign-in";
import { useBackTo } from "@/navigation/use-back-to";
import { useWindowClass } from "@/navigation/use-window-class";

import {
  knownRequest,
  requestHome,
  stateFromDraft,
  type RequestTarget,
} from "./assistance-request.form";
import { ASKING_CLOSED } from "./consultancy.format";
import { RequestHotelsCard } from "./request-hotels-card";
import { RequestMoreCard } from "./request-more-card";
import { RequestLinks, RequestSendButton } from "./request-send";
import { RequestSideCard } from "./request-side-card";
import {
  RequestWeddingCard,
  type AddHotelsProps,
  type RequestFormProps,
} from "./request-wedding-card";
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

/** Whom the request is for, under the phone's title: the hotel and its place, or how many hotels. */
function useTargetLine(target: RequestTarget): string | undefined {
  const ids = target.kind === "hotels" ? target.hotelIds : [];
  const { data: hotel } = useHotel(ids[0] ?? "");
  if (target.kind === "choose") return "Help me choose a hotel";
  if (!hotel) return undefined;
  if (ids.length > 1) return `${hotel.name} and ${ids.length - 1} more`;
  return `${hotel.name}, ${hotel.destination.name}`;
}

function AskHeader({ form }: RequestFormProps) {
  const { target } = form.state;
  const back = useBackTo(requestHome(target));
  const { isWide } = useWindowClass();
  const line = useTargetLine(target);
  const [hotelId = ""] = target.kind === "hotels" ? target.hotelIds : [];
  const { data: hotel } = useHotel(hotelId);
  if (!isWide) return <ScreenHeader title="Ask about your dates" subtitle={line} onBack={back} />;
  return (
    <Stack gap={3}>
      <BackLink label={hotel?.name ?? "Back"} onPress={back} testID="request-back" />
      <ScreenHeader
        size="display"
        titleClassName="text-3xl md:text-5xl lg:text-5.5xl"
        title="Ask AMPM to check your dates"
        subtitle="We talk to the hotel for you and answer you here. It isn’t a booking."
      />
    </Stack>
  );
}

/** Under the phone's cards: what sending does, asking more hotels, and keeping it for later. */
function AskNote({ form, onAddHotels }: AddHotelsProps) {
  return (
    <Stack gap={2}>
      <Row gap={2.5} align="start">
        <Icon name="clock" tone="muted" className="mt-0.5" />
        <Text tone="muted" className="flex-1 text-md" testID="request-note">
          {form.needs ?? "We talk to the hotel for you and answer you here. It isn’t a booking."}
        </Text>
      </Row>
      <RequestLinks form={form} onAddHotels={onAddHotels} />
    </Stack>
  );
}

function AskPage({ start }: { readonly start: RequestStart }) {
  const { isDesktop } = useWindowClass();
  const wedding = useWeddingDetails().data;
  const latest = useHotelEnquiries().items.find(({ status }) => status !== "draft");
  const form = useAssistanceRequest(start, knownRequest(wedding, latest));
  const { target } = start;
  const [isChoosing, setIsChoosing] = useState(
    target.kind === "choose" || target.hotelIds.length === 0,
  );
  const onAddHotels = isChoosing ? undefined : () => setIsChoosing(true);
  const cards = (
    <Stack gap={isDesktop ? 5 : 3}>
      <SendNotice form={form} />
      {isChoosing ? <RequestHotelsCard form={form} /> : null}
      <RequestWeddingCard form={form} />
      <RequestMoreCard form={form} />
      {isDesktop ? null : <AskNote form={form} onAddHotels={onAddHotels} />}
    </Stack>
  );
  return (
    <Screen
      width={isDesktop ? "split" : "content"}
      header={<AskHeader form={form} />}
      footer={isDesktop ? undefined : <RequestSendButton form={form} size="lg" />}
    >
      <Columns ratios={[1.7, 1]} gap={5.5} align="start">
        {cards}
        {isDesktop ? <RequestSideCard form={form} onAddHotels={onAddHotels} /> : null}
      </Columns>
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
    <Screen width="content" header={<ScreenHeader title="Ask about your dates" onBack={back} />}>
      {enquiry.isError ? (
        <QueryErrorState
          error={enquiry.error}
          onRetry={() => void enquiry.refetch()}
          onSignIn={goToSignIn}
          notFound={{ title: "Draft not found" }}
        />
      ) : (
        <Skeleton className="h-64 w-full rounded-xl" testID="request-loading" />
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
 * CP-07 (App-AskHotel, Portal-Ask): one page, filled in from what AMPM already knows, that asks about one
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
