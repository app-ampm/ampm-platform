import type { ReactNode } from "react";

import { useClientFunction } from "@ampm/api-client";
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
import { ProgrammeButtons } from "@/features/files/programme-buttons";
import { functionLook } from "@/features/wedding-functions/function-look";
import {
  cancelledWords,
  FUNCTION_NOT_FOUND,
  functionStatus,
} from "@/features/wedding-functions/functions.format";
import { useGoToSignIn } from "@/navigation/sign-in";
import { useBackTo } from "@/navigation/use-back-to";
import { useWindowClass } from "@/navigation/use-window-class";

import { FunctionDesigns } from "../family-designs/function-designs";
import { FunctionMenus } from "../family-menus/function-menus";
import { AskForAChange } from "./ask-for-a-change";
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

/** It to print and for a calendar, as it stands (CP-38, D-339); with no timings shared there is only its day to keep. */
const KeepIt = ({ projectId, fn }: Pick<FunctionPageProps, "projectId" | "fn">) => (
  <ProgrammeButtons
    projectId={projectId}
    functionId={fn.id}
    name={fn.name}
    hasPdf={fn.programme.length > 0}
  />
);

/** What they were shown for it: its designs, and what is served. */
const FunctionShown = (of: { readonly projectId: string; readonly functionId: string }) => (
  <>
    <FunctionDesigns {...of} />
    <FunctionMenus {...of} />
  </>
);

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
          <Panel title={programmeTitle(fn)} trailing={<KeepIt projectId={projectId} fn={fn} />}>
            <FamilyProgramme programme={fn.programme} />
          </Panel>
          <Stack gap={4.5}>
            <Panel title="Good to know">
              <FamilyFunctionDetails fn={fn} hasGuests />
            </Panel>
            <FunctionShown projectId={projectId} functionId={fn.id} />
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
function PhoneDetails({ projectId, fn }: Pick<FunctionPageProps, "projectId" | "fn">) {
  return (
    <>
      <Stack gap={2} className="border-t border-subtle pt-4">
        <Text variant="heading" accessibilityRole="header">
          {programmeTitle(fn)}
        </Text>
        <FamilyProgramme programme={fn.programme} />
        <KeepIt projectId={projectId} fn={fn} />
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
      {fn.cancelledAt ? (
        <Cancelled cancelledAt={fn.cancelledAt} />
      ) : (
        <PhoneDetails {...{ projectId, fn }} />
      )}
      {isOff(fn) ? null : <FunctionShown projectId={projectId} functionId={fn.id} />}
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
 * yet are never sent. What is designed for it (D-337) and served at it (D-380) stands on it too, and it can be printed
 * or kept in a calendar (D-339); its vendors join later.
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
