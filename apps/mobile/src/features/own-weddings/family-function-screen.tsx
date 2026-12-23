import type { ReactNode } from "react";

import { useClientFunction, useClientWeddings } from "@ampm/api-client";
import type { ClientFunctionDetail } from "@ampm/core";
import {
  ArchImage,
  Artwork,
  Button,
  Callout,
  Card,
  Columns,
  QueryErrorState,
  Row,
  Screen,
  ScreenHeader,
  Skeleton,
  Stack,
  StatusChip,
  Text,
  cn,
} from "@ampm/ui";

import { BackLink } from "@/components/back-link";
import { Panel } from "@/components/panel";
import { PicturePage } from "@/components/picture-page";
import { kindsFor } from "@/features/requests/ask.format";
import { askHref } from "@/features/requests/requests.format";
import { functionLook } from "@/features/wedding-functions/function-look";
import {
  cancelledWords,
  FUNCTION_NOT_FOUND,
  functionStatus,
} from "@/features/wedding-functions/functions.format";
import { useIsChatClient } from "@/navigation/client-chat";
import { useGoToSignIn } from "@/navigation/sign-in";
import { useBackTo } from "@/navigation/use-back-to";
import { usePageLink } from "@/navigation/use-page-link";
import { useWindowClass } from "@/navigation/use-window-class";

import { FunctionDesigns } from "../family-designs/function-designs";
import { FamilyFunctionDetails } from "./family-function-details";
import { FamilyProgramme } from "./family-programme";
import { familySentence, programmeTitle } from "./family-function.format";
import { ownWeddingHref } from "./own-wedding.format";

const PROGRAMME = "The programme";
const BACK_LABEL = "Back to the programme";
/** Portal-Function's arch. */
const ARCH = { width: 110, height: 120 } as const;

interface FunctionPageProps {
  readonly projectId: string;
  readonly fn: ClientFunctionDetail;
  readonly onBack: () => void;
  readonly tabBar?: ReactNode;
}

type FunctionOf = Pick<FunctionPageProps, "fn">;

const isOff = ({ status }: ClientFunctionDetail): boolean => status === "cancelled";

/** Its name, struck through once it is off (AC-07.4). */
function Name({ fn, className }: FunctionOf & { readonly className?: string | undefined }) {
  return (
    <Text
      variant="title"
      accessibilityRole="header"
      className={cn(className, isOff(fn) && "text-muted line-through")}
    >
      {fn.name}
    </Text>
  );
}

/** Whether it is going ahead. */
function Standing({ fn }: FunctionOf) {
  if (isOff(fn)) return null;
  const { label, icon } = functionStatus(fn.status);
  return (
    <StatusChip
      label={label}
      icon={icon}
      tone="info"
      className="self-start"
      testID="function-status"
    />
  );
}

/** All there is to say of one that is off: its timings and its dress code are no use to anyone now. */
function Cancelled({ cancelledAt }: { readonly cancelledAt: string }) {
  return (
    <Callout kind="info" title={cancelledWords(cancelledAt)} testID="function-cancelled">
      It isn’t part of your wedding any more.
    </Callout>
  );
}

/**
 * The way to have something of it changed: a request about this function (CP-36, D-320). Not on the sample
 * wedding a demo looks around, nor once the wedding is over.
 */
function AskForAChange({
  projectId,
  fn,
  className,
}: Pick<FunctionPageProps, "projectId" | "fn"> & { readonly className?: string | undefined }) {
  const link = usePageLink();
  const isTheirs = useIsChatClient();
  const wedding = useClientWeddings().data?.items.find(({ id }) => id === projectId);
  const kind = "change_request";
  if (isOff(fn) || !isTheirs || !kindsFor(wedding?.status).includes(kind)) return null;
  return (
    <Button
      variant="paper"
      icon="message"
      {...link(askHref({ weddingId: projectId, functionId: fn.id, kind }))}
      className={className}
      testID="function-ask"
    >
      Ask for a change
    </Button>
  );
}

/** The function on a card of its own colour, with its drawing in the arch (Portal-Function). */
function HeadingCard({ projectId, fn }: Pick<FunctionPageProps, "projectId" | "fn">) {
  const { tone, scene } = functionLook(fn.type);
  return (
    <Card
      tone={isOff(fn) ? "night" : tone}
      className="flex-row items-center gap-6 rounded-3xl p-5 pl-6"
      testID="function-heading"
    >
      <ArchImage
        scene={scene}
        edge={isOff(fn) ? "none" : "pearl"}
        behind={isOff(fn) ? "elevated" : "surface"}
        {...ARCH}
      />
      <Stack gap={2} className="min-w-0 flex-1">
        <Name fn={fn} />
        <Text weight="semibold">{familySentence(fn)}</Text>
        <Standing fn={fn} />
      </Stack>
      <AskForAChange projectId={projectId} fn={fn} className="self-center" />
    </Card>
  );
}

function DeskFunction({ projectId, fn, onBack, tabBar }: FunctionPageProps) {
  return (
    <Screen
      width="split"
      tabBar={tabBar}
      header={<BackLink label={PROGRAMME} onPress={onBack} testID="function-back" />}
      testID="family-function"
    >
      <HeadingCard projectId={projectId} fn={fn} />
      {fn.cancelledAt ? (
        <Cancelled cancelledAt={fn.cancelledAt} />
      ) : (
        <Columns ratios={[2.35, 1]} gap={4.5} align="start">
          <Panel title={programmeTitle(fn)}>
            <FamilyProgramme programme={fn.programme} />
          </Panel>
          <Stack gap={4.5}>
            <Panel title="Good to know">
              <FamilyFunctionDetails fn={fn} hasGuests />
            </Panel>
            <FunctionDesigns projectId={projectId} functionId={fn.id} />
          </Stack>
        </Columns>
      )}
    </Screen>
  );
}

/** Its name, and beside it for how many (App-Function). */
function PhoneTitle({ fn }: FunctionOf) {
  const { guestEstimate } = fn;
  return (
    <Row gap={3} align="start">
      <Name fn={fn} className="min-w-0 flex-1 text-5xl" />
      {guestEstimate === null || isOff(fn) ? null : (
        <Stack
          className="items-end"
          accessible
          accessibilityLabel={`${guestEstimate} ${guestEstimate === 1 ? "guest" : "guests"}`}
        >
          <Text variant="heading" accessibilityRole="none" className="text-3xl">
            {guestEstimate.toLocaleString("en-IN")}
          </Text>
          <Text weight="bold">{guestEstimate === 1 ? "guest" : "guests"}</Text>
        </Stack>
      )}
    </Row>
  );
}

/** How it goes and what to know, ruled lines on the function's own colour. */
function PhoneDetails({ fn }: FunctionOf) {
  return (
    <>
      <Stack gap={2} className="border-t border-subtle pt-4">
        <Text variant="heading" accessibilityRole="header">
          {programmeTitle(fn)}
        </Text>
        <FamilyProgramme programme={fn.programme} />
      </Stack>
      <Stack className="border-t border-subtle pt-3">
        <FamilyFunctionDetails fn={fn} />
      </Stack>
    </>
  );
}

/** A phone opens on the function's drawing, with its words on a sheet of its own colour (App-Function). */
function PhoneFunction({ projectId, fn, onBack, tabBar }: FunctionPageProps) {
  const { tone, scene } = functionLook(fn.type);
  return (
    <PicturePage
      sheet={isOff(fn) ? "night" : tone}
      tabBar={tabBar}
      picture={<Artwork name={scene} className="absolute inset-0" />}
      controls={
        <Button
          variant="paper"
          size="sm"
          icon="arrow-left"
          accessibilityLabel={BACK_LABEL}
          onPress={onBack}
          testID="function-back"
        />
      }
      testID="family-function"
    >
      <Stack gap={2.5}>
        <PhoneTitle fn={fn} />
        <Text weight="semibold">{familySentence(fn)}</Text>
        <Standing fn={fn} />
      </Stack>
      {fn.cancelledAt ? <Cancelled cancelledAt={fn.cancelledAt} /> : <PhoneDetails fn={fn} />}
      {isOff(fn) ? null : <FunctionDesigns projectId={projectId} functionId={fn.id} />}
      <AskForAChange projectId={projectId} fn={fn} className="self-stretch" />
    </PicturePage>
  );
}

export interface FamilyFunctionScreenProps {
  readonly projectId: string;
  readonly functionId: string;
  readonly tabBar?: ReactNode;
}

/**
 * One function of the family's wedding (CP-23, App-Function and Portal-Function, D-316): when and where, how it
 * goes hour by hour, what to wear, and the way to ask for a change. The team's notes and the lines not shared
 * yet are never sent. What is designed for it stands on it too (D-337); its menu and vendors join later.
 *
 *   <FamilyFunctionScreen projectId={projectId} functionId={functionId} tabBar={<AppTabBar />} />
 */
export function FamilyFunctionScreen({ projectId, functionId, tabBar }: FamilyFunctionScreenProps) {
  const { isWide } = useWindowClass();
  const fn = useClientFunction(projectId, functionId);
  const back = useBackTo(ownWeddingHref(projectId));
  const goToSignIn = useGoToSignIn();
  if (fn.data) {
    const Page = isWide ? DeskFunction : PhoneFunction;
    return <Page projectId={projectId} fn={fn.data} onBack={back} tabBar={tabBar} />;
  }
  return (
    <Screen
      width="split"
      tabBar={tabBar}
      header={<ScreenHeader title="Function" onBack={back} backLabel={BACK_LABEL} />}
    >
      {fn.isError ? (
        <QueryErrorState
          error={fn.error}
          onRetry={() => void fn.refetch()}
          onSignIn={goToSignIn}
          notFound={{
            ...FUNCTION_NOT_FOUND,
            action: { label: "Open the programme", onPress: back },
          }}
        />
      ) : (
        <Stack gap={4.5} testID="function-loading" accessible accessibilityLabel="Loading">
          <Skeleton className="h-40 w-full rounded-3xl" />
          <Skeleton className="h-72 w-full rounded-3xl" />
        </Stack>
      )}
    </Screen>
  );
}
