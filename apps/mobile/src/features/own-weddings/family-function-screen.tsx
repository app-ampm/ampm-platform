import type { ReactNode } from "react";

import { useClientFunction } from "@ampm/api-client";
import type { ClientFunctionDetail } from "@ampm/core";
import { Callout, QueryErrorState, Screen, ScreenHeader, Section, Skeleton, Stack } from "@ampm/ui";

import { PageColumns } from "@/components/page-columns";
import { Panel } from "@/components/panel";
import { ProgrammeButtons } from "@/features/files/programme-buttons";
import { cancelledWords, FUNCTION_NOT_FOUND } from "@/features/wedding-functions/functions.format";
import { useGoToSignIn } from "@/navigation/sign-in";
import { useBackTo } from "@/navigation/use-back-to";

import { FunctionDesigns } from "../family-designs/function-designs";
import { FunctionMenus } from "../family-menus/function-menus";
import { AskForAChange } from "./ask-for-a-change";
import { FamilyFunctionDetails } from "./family-function-details";
import { FamilyProgramme } from "./family-programme";
import { familySentence, programmeTitle } from "./family-function.format";
import { OwnWeddingTabs } from "./own-wedding-tabs";
import { ownWeddingHref } from "./own-wedding.format";

const ALL = "All functions";

interface FunctionPageProps {
  readonly projectId: string;
  readonly fn: ClientFunctionDetail;
}

/** All there is to say of one that is off: its timings and its dress code are no use to anyone now. */
function Cancelled({ cancelledAt }: { readonly cancelledAt: string }) {
  return (
    <Callout kind="info" title={cancelledWords(cancelledAt)} testID="function-cancelled">
      It isn’t part of your wedding any more.
    </Callout>
  );
}

/** It to print and for a calendar, as it stands (CP-38, D-339); with no timings shared there is only its day to keep. */
const KeepIt = ({ projectId, fn }: FunctionPageProps) => (
  <ProgrammeButtons
    projectId={projectId}
    functionId={fn.id}
    name={fn.name}
    hasPdf={fn.programme.length > 0}
    look="link"
    calendarLabel="Add to calendar"
  />
);

/** How it goes and what is designed for it; beside them where it is, what is served, and the way to change something. */
function FunctionPage({ projectId, fn }: FunctionPageProps) {
  if (fn.cancelledAt) return <Cancelled cancelledAt={fn.cancelledAt} />;
  const of = { projectId, functionId: fn.id };
  return (
    <PageColumns
      main={
        <>
          <Section title={programmeTitle(fn)} trailing={<KeepIt projectId={projectId} fn={fn} />}>
            <FamilyProgramme programme={fn.programme} />
          </Section>
          <FunctionDesigns {...of} />
        </>
      }
      side={
        <>
          <Panel title="Good to know">
            <FamilyFunctionDetails fn={fn} />
            <AskForAChange projectId={projectId} fn={fn} className="mt-2 self-stretch" />
          </Panel>
          <FunctionMenus {...of} />
        </>
      }
    />
  );
}

export interface FamilyFunctionScreenProps {
  readonly projectId: string;
  readonly functionId: string;
  readonly tabBar?: ReactNode;
}

/**
 * One function of the family's wedding (CP-23, AFunction, D-316): when and where, how it goes hour by hour, what to wear,
 * and the way to ask for a change. The team's notes and the lines not shared yet are never sent. What is designed for it
 * (D-337) and served at it (D-380) stands on it too, and it can be printed or kept in a calendar (D-339). The drawing of
 * the venue on the board waits until its measures reach the family.
 *
 *   <FamilyFunctionScreen projectId={projectId} functionId={functionId} tabBar={<AppTabBar />} />
 */
export function FamilyFunctionScreen({ projectId, functionId, tabBar }: FamilyFunctionScreenProps) {
  const fn = useClientFunction(projectId, functionId);
  const back = useBackTo(ownWeddingHref(projectId));
  const goToSignIn = useGoToSignIn();
  const isOff = fn.data?.status === "cancelled";
  return (
    <Screen
      width="split"
      tabBar={tabBar}
      header={
        <Stack gap={4} className="md:pb-2 lg:gap-6 lg:pb-4">
          <ScreenHeader
            size="display"
            title={fn.data?.name ?? "Function"}
            titleClassName={isOff ? "text-muted line-through" : undefined}
            subtitle={fn.data ? familySentence(fn.data) : undefined}
            onBack={back}
            backLabel={ALL}
          />
          <OwnWeddingTabs projectId={projectId} section="programme" onReselect={back} />
        </Stack>
      }
      testID="family-function"
    >
      {fn.data ? <FunctionPage projectId={projectId} fn={fn.data} /> : null}
      {fn.isError && !fn.data ? (
        <QueryErrorState
          error={fn.error}
          onRetry={() => void fn.refetch()}
          onSignIn={goToSignIn}
          notFound={{
            ...FUNCTION_NOT_FOUND,
            action: { label: "See all functions", onPress: back },
          }}
        />
      ) : null}
      {fn.isPending ? (
        <Stack gap={5} testID="function-loading" accessible accessibilityLabel="Loading">
          <Skeleton className="h-40 w-full rounded-md" />
          <Skeleton className="h-72 w-full rounded-md" />
        </Stack>
      ) : null}
    </Screen>
  );
}
