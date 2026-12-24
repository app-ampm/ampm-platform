import { useRouter } from "expo-router";
import type { ReactNode } from "react";

import { useClientBudgetLine } from "@ampm/api-client";
import { clientAmount, type ClientBudgetLine } from "@ampm/core";
import {
  Card,
  MoneyText,
  QueryErrorState,
  Screen,
  ScreenHeader,
  Skeleton,
  Stack,
  Text,
} from "@ampm/ui";

import { BackLink } from "@/components/back-link";
import { KeepState } from "@/lib/kept-state";
import { useGoToSignIn } from "@/navigation/sign-in";
import { useBackTo } from "@/navigation/use-back-to";
import { useWindowClass } from "@/navigation/use-window-class";

import { BudgetAnswers } from "./budget-answers";
import { BudgetQuestion } from "./budget-question";
import {
  answeredAsks,
  FAMILY_LINE_NOT_FOUND,
  familyStanding,
  lineAbout,
  waitingAsk,
} from "./family-budget.format";
import { weddingBudgetHref } from "./own-wedding.format";
import { useWeddingStops } from "./use-wedding-stops";
import { WeddingStopNote } from "./wedding-stop-note";

interface LineOf {
  readonly found: ClientBudgetLine;
}

/** The line while nothing about it waits for them: what is agreed, or planned so far. */
function Standing({ found }: LineOf) {
  const { approved, estimate, description } = found.line;
  const amount = approved ?? estimate;
  const planned = found.showsPlanned || estimate ? "Planned" : "So far";
  return (
    <Card
      tone="paper"
      className="gap-4 rounded-xl p-5 md:rounded-3xl md:p-7"
      testID="budget-standing"
    >
      <Stack gap={1.5}>
        <Text weight="semibold" tone="muted">
          {approved ? "Agreed" : planned}
        </Text>
        {amount ? (
          <MoneyText amount={clientAmount(amount.minor)} variant="display" />
        ) : (
          <Text variant="heading">
            {found.showsPlanned ? "Not known yet" : "Nothing to agree on yet"}
          </Text>
        )}
      </Stack>
      {description ? <Text>{description}</Text> : null}
      <Text tone="muted">{familyStanding(found, new Date())}</Text>
    </Card>
  );
}

function LineBody({ found, projectId }: LineOf & { readonly projectId: string }) {
  const stop = useWeddingStops()(projectId);
  const ask = waitingAsk(found);
  return (
    <Stack gap={4.5}>
      <WeddingStopNote stop={stop} />
      {ask ? (
        <BudgetQuestion line={found.line} ask={ask} isReadOnly={stop !== null} />
      ) : (
        <Standing found={found} />
      )}
      <BudgetAnswers asks={answeredAsks(found)} />
    </Stack>
  );
}

interface LineHeaderProps {
  readonly found: ClientBudgetLine | undefined;
  readonly projectId: string;
}

function LineHeader({ found, projectId }: LineHeaderProps) {
  const { isWide } = useWindowClass();
  const back = useBackTo(weddingBudgetHref(projectId));
  const title = found?.line.title ?? "Your budget";
  const subtitle = found ? lineAbout(found.line) : undefined;
  if (!isWide) return <ScreenHeader title={title} subtitle={subtitle} onBack={back} />;
  return (
    <Stack gap={2}>
      <BackLink label="Back" onPress={back} testID="budget-line-back" />
      <ScreenHeader size="display" title={title} subtitle={subtitle} />
    </Stack>
  );
}

function LineLoading() {
  return (
    <Stack gap={4.5} testID="budget-line-loading" accessible accessibilityLabel="Loading">
      <Skeleton className="h-72 w-full rounded-3xl" />
      <Skeleton className="h-28 w-full rounded-3xl" />
    </Stack>
  );
}

export interface FamilyBudgetLineScreenProps {
  readonly projectId: string;
  readonly lineId: string;
  readonly tabBar?: ReactNode;
}

/**
 * One line of the family's own budget (CP-25, CP-35, D-323): what AMPM asks them to agree to and the way to say
 * yes, ask for changes or say no; or what is planned or agreed. What it costs AMPM is never sent.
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
      width="content"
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
