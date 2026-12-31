import { useState, type ReactNode } from "react";

import { useBudgetLine, useWedding } from "@ampm/api-client";
import type { BudgetLineInternalView, WeddingProjectStaffView } from "@ampm/core";
import { QueryErrorState, Screen, ScreenHeader, Skeleton, Stack } from "@ampm/ui";

import { PageColumns } from "@/components/page-columns";
import { WeddingHead } from "@/features/weddings/wedding-head";
import { weddingBudgetHref } from "@/features/weddings/weddings.format";
import { useGoToSignIn } from "@/navigation/sign-in";
import { useBackTo } from "@/navigation/use-back-to";

import { BUDGET_LINE_NOT_FOUND, priceText, WHOLE_WEDDING } from "./budget.format";
import { LineInternal } from "./line-costs";
import { LineActions, LineHeading } from "./line-heading";
import { LineHistory } from "./line-history";
import { LineSheets, type LineAsking } from "./line-sheets";
import { useBudgetPermissions } from "./use-budget-permissions";

const BACK_LABEL = "Back to the budget";

interface LinePageProps {
  readonly wedding: WeddingProjectStaffView;
  readonly line: BudgetLineInternalView;
  readonly tabBar: ReactNode;
}

function LoadedLine({ wedding, line, tabBar }: LinePageProps) {
  const [asking, setAsking] = useState<LineAsking | null>(null);
  const rights = useBudgetPermissions(wedding).rightsOn(line);
  const isInternal = rights.readsCost || rights.readsSpent;
  // What the family agreed to counts; until they do, what they would be asked about.
  const amount = line.approved ?? line.estimate;
  return (
    <>
      <Screen width="wide" tabBar={tabBar} testID="budget-line">
        <WeddingHead
          wedding={wedding}
          section="budget"
          record={amount ? priceText(amount) : "No amount yet"}
          line={`${line.title}, ${line.function?.name ?? WHOLE_WEDDING}`}
          actions={<LineActions line={line} rights={rights} onAsk={setAsking} />}
        />
        <PageColumns
          look="close"
          ratio={1.3}
          main={
            <>
              <LineHeading wedding={wedding} line={line} rights={rights} onAsk={setAsking} />
              <LineHistory projectId={wedding.id} line={line} />
            </>
          }
          side={isInternal ? <LineInternal wedding={wedding} line={line} rights={rights} /> : null}
        />
      </Screen>
      <LineSheets
        wedding={wedding}
        line={line}
        rights={rights}
        asking={asking}
        onClose={() => setAsking(null)}
      />
    </>
  );
}

export interface BudgetLineScreenProps {
  readonly projectId: string;
  readonly lineId: string;
  readonly tabBar?: ReactNode;
}

/**
 * TW-37, one line of a wedding's budget (ALineTeam, D-323), headed by its amount: what is planned and approved, where it stands with the
 * family, what it costs AMPM, the contract that pays for it and what was spent so far (D-324) for those who may
 * know, and what has been agreed and corrected. One that is not this person's,
 * or that does not exist, reads the same.
 *
 *   <BudgetLineScreen projectId={projectId} lineId={lineId} tabBar={<AppTabBar />} />
 */
export function BudgetLineScreen({ projectId, lineId, tabBar }: BudgetLineScreenProps) {
  const wedding = useWedding(projectId);
  const line = useBudgetLine(projectId, lineId);
  const back = useBackTo(weddingBudgetHref(projectId));
  const goToSignIn = useGoToSignIn();
  if (wedding.data && line.data) {
    return <LoadedLine wedding={wedding.data} line={line.data} tabBar={tabBar} />;
  }
  const failed = [wedding, line].find(({ isError }) => isError);
  return (
    <Screen
      width="wide"
      tabBar={tabBar}
      header={<ScreenHeader title="Budget line" onBack={back} backLabel={BACK_LABEL} />}
    >
      {failed?.error ? (
        <QueryErrorState
          error={failed.error}
          onRetry={() => void failed.refetch()}
          onSignIn={goToSignIn}
          signIn={{ title: "Sign in to view this line" }}
          notFound={BUDGET_LINE_NOT_FOUND}
        />
      ) : (
        <Stack gap={4.5} testID="budget-line-loading">
          <Skeleton className="h-56 w-full" />
          <Skeleton className="h-56 w-full" />
        </Stack>
      )}
    </Screen>
  );
}
