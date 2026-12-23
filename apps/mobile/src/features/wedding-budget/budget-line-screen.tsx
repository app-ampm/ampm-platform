import { useState, type ReactNode } from "react";

import { useBudgetLine, useBudgetLineCosts, useWedding } from "@ampm/api-client";
import type { BudgetLineInternalView, WeddingProjectStaffView } from "@ampm/core";
import {
  Columns,
  QueryErrorState,
  Screen,
  ScreenHeader,
  Skeleton,
  Stack,
  useLayoutAt,
} from "@ampm/ui";

import { WideWeddingFrame } from "@/features/weddings/wedding-frame";
import { weddingBudgetHref } from "@/features/weddings/weddings.format";
import { useGoToSignIn } from "@/navigation/sign-in";
import { useBackTo } from "@/navigation/use-back-to";

import { BUDGET_LINE_NOT_FOUND } from "./budget.format";
import { LineInternal } from "./line-costs";
import { LineHeading } from "./line-heading";
import { LineHistory } from "./line-history";
import { LineSpent } from "./line-spent";
import { LineSheets, type LineAsking } from "./line-sheets";
import { useBudgetPermissions, type LineRights } from "./use-budget-permissions";

const BACK_LABEL = "Back to the budget";

interface LinePageProps {
  readonly wedding: WeddingProjectStaffView;
  readonly line: BudgetLineInternalView;
  readonly tabBar: ReactNode;
}

interface LinePartsProps extends Pick<LinePageProps, "wedding" | "line"> {
  readonly rights: LineRights;
  readonly onAsk: (asking: LineAsking) => void;
}

/** The line, what only the team knows of it, and what has been agreed: side by side on a computer. */
function LineParts({ wedding, line, rights, onAsk }: LinePartsProps) {
  const isWide = useLayoutAt("lg");
  const projectId = wedding.id;
  const heading = <LineHeading line={line} rights={rights} onAsk={onAsk} />;
  const { data: costs } = useBudgetLineCosts(projectId, line.id, { enabled: rights.readsCost });
  const internal = <LineInternal wedding={wedding} line={line} rights={rights} />;
  const spent = rights.readsSpent ? (
    <LineSpent projectId={projectId} lineId={line.id} cost={costs?.cost} rights={rights} />
  ) : null;
  const history = <LineHistory projectId={projectId} line={line} />;
  if (!isWide) {
    return (
      <Stack gap={4.5}>
        {heading}
        {internal}
        {spent}
        {history}
      </Stack>
    );
  }
  return (
    <Columns ratios={[2, 1]} gap={4.5} align="start">
      <Stack gap={4.5}>
        {heading}
        {spent}
        {history}
      </Stack>
      {internal}
    </Columns>
  );
}

/** From 768 up the page keeps the wedding's own head and tabs; a phone names the wedding over it. */
function LoadedLine({ wedding, line, tabBar }: LinePageProps) {
  const isWide = useLayoutAt("md");
  const back = useBackTo(weddingBudgetHref(wedding.id));
  // Held here, over either page, so turning a phone on its side keeps what is typed.
  const [asking, setAsking] = useState<LineAsking | null>(null);
  const rights = useBudgetPermissions(wedding).rightsOn(line);
  const parts = <LineParts wedding={wedding} line={line} rights={rights} onAsk={setAsking} />;
  return (
    <>
      {isWide ? (
        <WideWeddingFrame
          wedding={wedding}
          section="budget"
          tabBar={tabBar}
          onBack={back}
          backLabel={BACK_LABEL}
          testID="budget-line"
        >
          {parts}
        </WideWeddingFrame>
      ) : (
        <Screen
          width="wide"
          tabBar={tabBar}
          header={<ScreenHeader title={wedding.name} onBack={back} backLabel={BACK_LABEL} />}
          testID="budget-line"
        >
          {parts}
        </Screen>
      )}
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
 * TW-37, one line of a wedding's budget (D-323): what is planned and approved, where it stands with the
 * family, what it costs AMPM, the contract that pays for it and what was spent so far (D-324) for those who may
 * know, and what has been agreed and corrected. Its payments join with slice 3d. One that is not this person's,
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
          <Skeleton className="h-56 w-full rounded-3xl" />
          <Skeleton className="h-56 w-full rounded-3xl" />
        </Stack>
      )}
    </Screen>
  );
}
