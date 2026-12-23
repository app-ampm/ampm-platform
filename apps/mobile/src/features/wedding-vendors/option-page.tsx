import { useState } from "react";

import type { VendorOptionItem, WeddingProjectStaffView } from "@ampm/core";
import { Columns, Stack, useLayoutAt } from "@ampm/ui";

import { DeliveryPanel } from "@/features/vendor-delivery/delivery-panel";
import { VendorPapersPanel } from "@/features/vendor-delivery/vendor-papers-panel";
import { QuotesPanel } from "@/features/vendor-prices/quotes-panel";
import { VendorPrice } from "@/features/vendor-prices/vendor-price";

import { OptionAnswerPanel } from "./option-answer-panel";
import { OptionDaysPanel } from "./option-days-panel";
import { OptionHeading, type OptionAsking } from "./option-heading";
import { OptionSheet } from "./option-sheet";
import { OptionTalk } from "./option-talk";
import { OptionTeamParts } from "./option-team-parts";
import { SendOptionsSheet } from "./send-options-sheet";
import { TakeOffSheet } from "./take-off-sheet";
import { useVendorOptionPermissions } from "./use-vendor-option-permissions";
import type { Approver } from "./vendor-answer.form";
import { VendorAnswerSheet } from "./vendor-answer-sheet";

export interface OptionPageProps {
  readonly wedding: WeddingProjectStaffView;
  readonly option: VendorOptionItem;
  /** Every vendor of the wedding, this one among them. */
  readonly options: readonly VendorOptionItem[];
  /** Those of the family who can answer, for who writes an answer down. */
  readonly approvers: readonly Approver[];
}

interface PartsProps extends Pick<OptionPageProps, "wedding" | "option" | "options"> {
  readonly onAsk: (asking: OptionAsking) => void;
}

/**
 * The vendor, the family's answer, what it brings, its price, what is said of it and its days; what only the team reads
 * stands beside them on a computer.
 */
function OptionParts({ wedding, option, options, onAsk }: PartsProps) {
  const isWide = useLayoutAt("lg");
  const rights = useVendorOptionPermissions(wedding).rightsOn(option);
  const main = (
    <Stack gap={4.5}>
      <OptionHeading option={option} rights={rights} onAsk={onAsk} />
      {option.answer ? (
        <OptionAnswerPanel projectId={wedding.id} optionId={option.id} answer={option.answer} />
      ) : null}
      <DeliveryPanel wedding={wedding} option={option} />
      <VendorPrice wedding={wedding} option={option} options={options} />
      {rights.canReadTalk ? (
        <OptionTalk projectId={wedding.id} option={option} canWrite={rights.canWriteToFamily} />
      ) : null}
      {"days" in option ? <OptionDaysPanel days={option.days} /> : null}
    </Stack>
  );
  const team = (
    <Stack gap={4.5}>
      <VendorPapersPanel wedding={wedding} option={option} />
      <QuotesPanel wedding={wedding} option={option} />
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
export function OptionPage({ wedding, option, options, approvers }: OptionPageProps) {
  const [asking, setAsking] = useState<OptionAsking | null>(null);
  const { decisions } = useVendorOptionPermissions(wedding).rightsOn(option);
  const onClose = (): void => setAsking(null);
  const projectId = wedding.id;
  return (
    <>
      <OptionParts {...{ wedding, option, options }} onAsk={setAsking} />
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
