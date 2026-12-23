import { useState } from "react";

import type { VendorOptionItem, WeddingProjectStaffView } from "@ampm/core";
import { Columns, Stack, useLayoutAt } from "@ampm/ui";

import { OptionAnswerPanel } from "./option-answer-panel";
import { OptionDaysPanel } from "./option-days-panel";
import { OptionHeading, type OptionAsking } from "./option-heading";
import { OptionSheet } from "./option-sheet";
import { OptionTeamParts } from "./option-team-parts";
import { SendOptionsSheet } from "./send-options-sheet";
import { TakeOffSheet } from "./take-off-sheet";
import { useVendorOptionPermissions } from "./use-vendor-option-permissions";
import type { Approver } from "./vendor-answer.form";
import { VendorAnswerSheet } from "./vendor-answer-sheet";

export interface OptionPageProps {
  readonly wedding: WeddingProjectStaffView;
  readonly option: VendorOptionItem;
  /** Those of the family who can answer, for who writes an answer down. */
  readonly approvers: readonly Approver[];
}

interface PartsProps extends Pick<OptionPageProps, "wedding" | "option"> {
  readonly onAsk: (asking: OptionAsking) => void;
}

/** The vendor, the family's answer and its days; what only the team reads stands beside them on a computer. */
function OptionParts({ wedding, option, onAsk }: PartsProps) {
  const isWide = useLayoutAt("lg");
  const rights = useVendorOptionPermissions(wedding).rightsOn(option);
  const main = (
    <Stack gap={4.5}>
      <OptionHeading option={option} rights={rights} onAsk={onAsk} />
      {option.answer ? (
        <OptionAnswerPanel projectId={wedding.id} optionId={option.id} answer={option.answer} />
      ) : null}
      {"days" in option ? <OptionDaysPanel days={option.days} /> : null}
    </Stack>
  );
  const team = (
    <Stack gap={4.5}>
      <OptionTeamParts projectId={wedding.id} option={option} rights={rights} />
    </Stack>
  );
  if (isWide) {
    return (
      <Columns ratios={[2, 1]} gap={4.5} align="start">
        {main}
        {team}
      </Columns>
    );
  }
  return (
    <Stack gap={4.5}>
      {main}
      {team}
    </Stack>
  );
}

/**
 * One vendor of a wedding, and what its buttons open over it, one at a time.
 *
 *   <OptionPage wedding={wedding} option={option} approvers={approvers} />
 */
export function OptionPage({ wedding, option, approvers }: OptionPageProps) {
  const [asking, setAsking] = useState<OptionAsking | null>(null);
  const { decisions } = useVendorOptionPermissions(wedding).rightsOn(option);
  const onClose = (): void => setAsking(null);
  const projectId = wedding.id;
  return (
    <>
      <OptionParts wedding={wedding} option={option} onAsk={setAsking} />
      <SendOptionsSheet
        wedding={wedding}
        options={[option]}
        hasApprover={approvers.length > 0}
        isOpen={asking === "send"}
        onClose={onClose}
      />
      <VendorAnswerSheet
        {...{ projectId, option, decisions, approvers, onClose }}
        isOpen={asking === "answer"}
      />
      <OptionSheet wedding={wedding} option={option} isOpen={asking === "edit"} onClose={onClose} />
      <TakeOffSheet
        projectId={projectId}
        option={option}
        isOpen={asking === "take-off"}
        onClose={onClose}
      />
    </>
  );
}
