import { useState } from "react";
import { View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useClientRequest, useClientWedding } from "@ampm/api-client";
import type { ClientRequestDetail } from "@ampm/core";
import {
  Button,
  Card,
  Columns,
  ProgressBar,
  QueryErrorState,
  Row,
  Screen,
  ScreenHeader,
  Skeleton,
  Stack,
  StatusChip,
  Text,
} from "@ampm/ui";

import { ClockOverPicture } from "@/components/clock-over-picture";
import { BackLink } from "@/components/back-link";
import { FactRows, type FactRow } from "@/components/fact-rows";
import { Panel } from "@/components/panel";
import { useReaderId } from "@/features/approvals/use-reader-id";
import { KeepState } from "@/lib/kept-state";
import { useGoToSignIn } from "@/navigation/sign-in";
import { useBackTo } from "@/navigation/use-back-to";
import { useWindowClass } from "@/navigation/use-window-class";

import { RequestReply, RequestThread } from "./request-thread";
import { RequestWithdraw } from "./request-withdraw";
import {
  aboutWords,
  answererName,
  askedLine,
  leadOf,
  requestChip,
  requestTone,
  requestNews,
  requestNumber,
  requestSteps,
  REQUESTS,
  writtenDown,
} from "./requests.format";

const BACK_LABEL = "Back to your requests";

interface PageProps {
  readonly request: ClientRequestDetail;
  /** Whoever has it, or whoever runs the wedding, by first name. */
  readonly who: string;
  /** The family has more than one wedding, so the page says which it is for. */
  readonly hasMany: boolean;
  readonly onBack: () => void;
}

/** How far along it is, in flowers on the card's paper; nothing for one that came to nothing. */
function Progress({ request, className }: Pick<PageProps, "request"> & { className?: string }) {
  const standing = requestSteps(request);
  if (!standing) return null;
  const { steps, done } = standing;
  return (
    <ProgressBar
      value={done / steps}
      steps={steps}
      label="Your request"
      valueText={`${done} of ${steps} done`}
      {...(className ? { className } : {})}
    />
  );
}

/** Where it stands in words, and that AMPM wrote it down for them when they did not send it themselves. */
function News({ request, who }: Pick<PageProps, "request" | "who">) {
  const readerId = useReaderId();
  const written = writtenDown(request);
  return (
    <>
      <Text tone="muted">{requestNews(request, who, readerId)}</Text>
      {written ? (
        <Text tone="muted" className="text-md" testID="request-written-down">
          {written}
        </Text>
      ) : null}
    </>
  );
}

/** A phone's card over the thread: how far it is, who has it, and the way to take it back (App-Request). */
function PhoneStanding({ request, who, hasMany }: Omit<PageProps, "onBack">) {
  const readerId = useReaderId();
  const isTheirs = request.askedBy.id === readerId;
  return (
    <Card tone="paper" className="gap-3 rounded-xl p-4.5" testID="request-standing">
      <Row gap={3.5} align="center">
        <Progress request={request} className="w-32" />
        <Text weight="extrabold" className="min-w-0 flex-1" testID="request-status">
          {requestChip(request).label}
        </Text>
      </Row>
      <News request={request} who={who} />
      {isTheirs && !hasMany ? null : (
        <Text tone="muted" className="text-md">
          {hasMany
            ? `${request.wedding.name}. ${askedLine(request, readerId, new Date())}`
            : `Asked by ${askedLine(request, readerId, new Date())}`}
        </Text>
      )}
      <RequestWithdraw request={request} />
    </Card>
  );
}

/** The request's number, its name and the way back, on the colour of what it is about (App-Request). */
function PhoneHead({ request, onBack }: Pick<PageProps, "request" | "onBack">) {
  const insets = useSafeAreaInsets();
  return (
    <Card tone={requestTone(request)} padding="none" className="rounded-none rounded-b-3xl">
      {/* The clock's height is the device's own measure. */}
      <View className="gap-3.5 px-4.5 pb-14" style={{ paddingTop: insets.top }}>
        <ClockOverPicture />
        <Row gap={3} align="center" className="pt-2">
          <Button
            variant="paper"
            size="sm"
            icon="arrow-left"
            accessibilityLabel={BACK_LABEL}
            onPress={onBack}
            testID="request-back"
          />
          <Text weight="bold" className="min-w-0 flex-1">
            {requestNumber(request)}
          </Text>
        </Row>
        <Text variant="title" accessibilityRole="header">
          {request.title}
        </Text>
      </View>
    </Card>
  );
}

/** A phone: the colour, the card that laps over it, the talk, and the field at the foot. */
function PhoneRequest(page: PageProps) {
  const { request, who } = page;
  const [writes, setWrites] = useState(0);
  const onWrite = (): void => setWrites((count) => count + 1);
  return (
    <Screen
      width="full"
      edges="bleed"
      contentClassName="gap-0 px-0 pt-0"
      followKey={writes}
      footer={<RequestReply request={request} who={who} onWrite={onWrite} />}
      testID="request-screen"
    >
      <PhoneHead request={request} onBack={page.onBack} />
      <Stack gap={4.5} className="-mt-9 px-4.5">
        <PhoneStanding {...page} />
        <RequestThread request={request} />
      </Stack>
    </Screen>
  );
}

function factsOf({ request, hasMany }: PageProps): readonly FactRow[] {
  const about = aboutWords(request);
  return [
    { key: "number", label: "Number", value: String(request.number) },
    ...(about ? [{ key: "about", label: "About", value: about }] : []),
    ...(hasMany ? [{ key: "wedding", label: "Wedding", value: request.wedding.name }] : []),
    { key: "with", label: "With", value: request.takenBy?.name ?? "Your AMPM team" },
  ];
}

/** A desk: the talk, and beside it where it stands (Portal-Request). */
function DeskRequest(page: PageProps) {
  const { request, who } = page;
  const readerId = useReaderId();
  return (
    <Screen
      width="split"
      header={
        <Stack gap={3}>
          <BackLink label="Requests" onPress={page.onBack} testID="request-back" />
          <ScreenHeader
            size="display"
            title={request.title}
            subtitle={`Asked by ${askedLine(request, readerId, new Date()).replace(/^You/, "you")}`}
            actions={<StatusChip {...requestChip(request)} testID="request-status" />}
          />
        </Stack>
      }
      testID="request-screen"
    >
      <Columns ratios={[2.5, 1]} gap={5.5} align="start">
        <Stack gap={5}>
          <RequestThread request={request} />
          <RequestReply request={request} who={who} />
        </Stack>
        <Panel title="Where it stands" testID="request-standing">
          <Progress request={request} />
          <News request={request} who={who} />
          <FactRows items={factsOf(page)} />
          <RequestWithdraw request={request} />
        </Panel>
      </Columns>
    </Screen>
  );
}

function RequestLoading() {
  return (
    <Stack gap={4.5} testID="request-loading" accessible accessibilityLabel="Loading">
      <Skeleton className="h-40 w-full rounded-3xl" />
      <Skeleton className="h-20 w-4/5 self-end rounded-xl" />
    </Stack>
  );
}

export interface RequestScreenProps {
  readonly requestId: string;
  readonly hasMany: boolean;
}

/**
 * CP-37 (App-Request, Portal-Request): one thing the family asked, where it stands, and the talk about it.
 * Either of them writes back until it is finished; whoever asked can take it back.
 * At `/portal/wedding/requests/[requestId]`.
 *
 *   <RequestScreen requestId={requestId} hasMany={weddings.length > 1} />
 */
export function RequestScreen({ requestId, hasMany }: RequestScreenProps) {
  const { isWide } = useWindowClass();
  const request = useClientRequest(requestId);
  const team = useClientWedding(request.data?.wedding.id ?? "").data?.team;
  const back = useBackTo(REQUESTS);
  const goToSignIn = useGoToSignIn();
  if (request.data) {
    const Page = isWide ? DeskRequest : PhoneRequest;
    const who = answererName(request.data, leadOf(team).name);
    return (
      <KeepState>
        <Page request={request.data} who={who} hasMany={hasMany} onBack={back} />
      </KeepState>
    );
  }
  return (
    <Screen
      width="split"
      header={<ScreenHeader title="Request" onBack={back} backLabel={BACK_LABEL} />}
    >
      {request.isError ? (
        <QueryErrorState
          error={request.error}
          onRetry={() => void request.refetch()}
          onSignIn={goToSignIn}
          notFound={{
            title: "This request isn’t here",
            description: "It may have been removed, or it’s for another wedding.",
            action: { label: "See your requests", onPress: back },
          }}
        />
      ) : (
        <RequestLoading />
      )}
    </Screen>
  );
}
