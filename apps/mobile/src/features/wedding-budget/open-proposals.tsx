import { useState } from "react";

import { useBudgetProposals } from "@ampm/api-client";
import {
  capitalised,
  countWord,
  type BudgetProposal,
  type WeddingProjectStaffView,
} from "@ampm/core";
import { Button } from "@ampm/ui";

import { ActionBanner } from "@/components/action-banner";

import { FromProposalSheet } from "./from-proposal-sheet";
import { useBudgetPermissions } from "./use-budget-permissions";

const NONE: readonly BudgetProposal[] = [];

/** The hotels' proposals the family has accepted that the budget lacks, for one who may add them. */
export function useOpenProposals(wedding: WeddingProjectStaffView): readonly BudgetProposal[] {
  const { canAdd } = useBudgetPermissions(wedding);
  const { data } = useBudgetProposals(wedding.id, { enabled: canAdd });
  return canAdd ? (data?.items ?? NONE) : NONE;
}

/** What the band says of the accepted proposals the budget lacks. */
function openProposalWords(proposals: readonly BudgetProposal[]) {
  const [first] = proposals;
  if (proposals.length === 1 && first) {
    return {
      title: `${first.hotel.name} is accepted, and isn’t in the budget yet`,
      body: "Its price is agreed, so the line comes in approved.",
      action: "Put it on the budget",
    };
  }
  return {
    title: `${capitalised(countWord(proposals.length))} accepted proposals aren’t in the budget yet`,
    body: "Their prices are agreed, so each line comes in approved.",
    action: "Put them on the budget",
  };
}

export interface OpenProposalsProps {
  readonly wedding: WeddingProjectStaffView;
  readonly proposals: readonly BudgetProposal[];
}

/** The proposals the budget lacks, on the page's ivory band, and the way to put them on it. */
export function OpenProposals({ wedding, proposals }: OpenProposalsProps) {
  const { canAdd } = useBudgetPermissions(wedding);
  const [isOpen, setIsOpen] = useState(false);
  if (!canAdd) return null;
  const words = openProposalWords(proposals);
  return (
    <>
      {proposals.length > 0 ? (
        <ActionBanner
          icon="file"
          title={words.title}
          action={
            <Button variant="ink" onPress={() => setIsOpen(true)} testID="budget-from-proposal">
              {words.action}
            </Button>
          }
          testID="budget-open-proposals"
        >
          {words.body}
        </ActionBanner>
      ) : null}
      <FromProposalSheet
        projectId={wedding.id}
        proposals={proposals}
        open={isOpen}
        onClose={() => setIsOpen(false)}
      />
    </>
  );
}
