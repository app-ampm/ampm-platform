import { useRouter } from "expo-router";
import type { ReactNode } from "react";

import { useClientBudgetLine } from "@ampm/api-client";
import type { ClientBudgetLine } from "@ampm/core";
import { QueryErrorState, Screen, ScreenHeader, Section, Skeleton, Stack, Text } from "@ampm/ui";

import { PageColumns } from "@/components/page-columns";
import { KeepState } from "@/lib/kept-state";
import { useGoToSignIn } from "@/navigation/sign-in";
import { useBackTo } from "@/navigation/use-back-to";

import { AskAboutMoney } from "./ask-about-money";
import { BudgetAnswers } from "./budget-answers";
import { BudgetLineStanding } from "./budget-line-standing";
import { BudgetQuestion } from "./budget-question";
import { answeredAsks, FAMILY_LINE_NOT_FOUND, lineAbout, waitingAsk } from "./family-budget.format";
import { OwnWeddingTabs } from "./own-wedding-tabs";
import { weddingBudgetHref } from "./own-wedding.format";
import { useWeddingStops } from "./use-wedding-stops";
import { WeddingStopNote } from "./wedding-stop-note";

/** What AMPM wrote of it: what is asked now, or the line as it stands. */
function WhatsInIt({ text }: { readonly text: string | null }) {
  if (!text) return null;
  return (
    <Section title="What’s in it">
      <Text>{text}</Text>
    </Section>
  );
}

interface LineBodyProps {
  readonly found: ClientBudgetLine;
  readonly projectId: string;
}

/**
 * While AMPM asks for a yes, the ivory card is the question and comes first on a phone; else it is the way to ask about
 * the line, after how it stands (ABudgetLine).
 */
function LineBody({ found, projectId }: LineBodyProps) {
  const stop = useWeddingStops()(projectId);
  const ask = waitingAsk(found);
  const answers = <BudgetAnswers asks={answeredAsks(found)} />;
  return (
    <>
      <WeddingStopNote stop={stop} />
      {ask ? (
        <PageColumns
          isSideFirst
          main={
            <>
              <WhatsInIt text={ask.description ?? found.line.description} />
              {answers}
              <AskAboutMoney projectId={projectId} />
            </>
          }
          side={<BudgetQuestion line={found.line} ask={ask} isReadOnly={stop !== null} />}
        />
      ) : (
        <PageColumns
          main={
            <>
              <BudgetLineStanding found={found} />
              <WhatsInIt text={found.line.description} />
              {answers}
            </>
          }
          side={<AskAboutMoney projectId={projectId} isMain />}
        />
      )}
    </>
  );
}

function LineHeader({
  found,
  projectId,
}: Pick<LineBodyProps, "projectId"> & { readonly found: ClientBudgetLine | undefined }) {
  const back = useBackTo(weddingBudgetHref(projectId));
  return (
    <Stack gap={4} className="md:pb-2 lg:gap-6 lg:pb-4">
      <ScreenHeader
        size="display"
        title={found?.line.title ?? "Your budget"}
        subtitle={found ? lineAbout(found.line) : undefined}
        onBack={back}
        backLabel="Budget"
      />
      <OwnWeddingTabs projectId={projectId} section="budget" onReselect={back} />
    </Stack>
  );
}

function LineLoading() {
  return (
    <Stack gap={5} testID="budget-line-loading" accessible accessibilityLabel="Loading">
      <Skeleton className="h-72 w-full rounded-md" />
      <Skeleton className="h-28 w-full rounded-md" />
    </Stack>
  );
}

export interface FamilyBudgetLineScreenProps {
  readonly projectId: string;
  readonly lineId: string;
  readonly tabBar?: ReactNode;
}

/**
 * One line of the family's own budget (CP-25, CP-35, ABudgetLine, D-323): what AMPM asks them to agree to and the way to
 * say yes, ask for changes or say no; or what is planned or agreed. What it costs AMPM is never sent.
 *
 *   <FamilyBudgetLineScreen projectId={projectId} lineId={lineId} tabBar={<AppTabBar />} />
 */
export function FamilyBudgetLineScreen({ projectId, lineId, tabBar }: FamilyBudgetLineScreenProps) {
  const line = useClientBudgetLine(projectId, lineId);
  const goToSignIn = useGoToSignIn();
  const router = useRouter();
  const budget = weddingBudgetHref(projectId);
  return (
    <Screen
      width="split"
      tabBar={tabBar}
      header={<LineHeader found={line.data} projectId={projectId} />}
      testID="family-budget-line"
    >
      {line.isPending ? (
        <LineLoading />
      ) : line.isError ? (
        <QueryErrorState
          error={line.error}
          onRetry={() => void line.refetch()}
          onSignIn={goToSignIn}
          notFound={{
            ...FAMILY_LINE_NOT_FOUND,
            action: { label: "See your budget", onPress: () => router.replace(budget) },
          }}
        />
      ) : (
        <KeepState key={lineId}>
          <LineBody found={line.data} projectId={projectId} />
        </KeepState>
      )}
    </Screen>
  );
}
