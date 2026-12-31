import { useState } from "react";

import type { VendorOptionItem, WeddingProjectStaffView } from "@ampm/core";
import { Text } from "@ampm/ui";

import { Panel } from "@/components/panel";
import { PageColumns } from "@/components/page-columns";
import { DeliveryPanel } from "@/features/vendor-delivery/delivery-panel";
import { VendorPapersPanel } from "@/features/vendor-delivery/vendor-papers-panel";
import { CostPanel } from "@/features/vendor-prices/cost-panel";
import { PriceNote } from "@/features/vendor-prices/price-note";
import { QuotesPanel } from "@/features/vendor-prices/quotes-panel";
import { VendorPrice } from "@/features/vendor-prices/vendor-price";

import { OptionAnswerPanel } from "./option-answer-panel";
import { OptionDaysPanel } from "./option-days-panel";
import { OptionHeading, type OptionAsking } from "./option-heading";
import { OptionSheet } from "./option-sheet";
import { OptionTalk } from "./option-talk";
import { OptionTeamParts } from "./option-team-parts";
import { OptionWork } from "./option-work";
import { SendOptionsSheet } from "./send-options-sheet";
import { TakeOffSheet } from "./take-off-sheet";
import { useVendorOptionPermissions } from "./use-vendor-option-permissions";
import type { Approver } from "./vendor-answer.form";
import { VendorAnswerSheet } from "./vendor-answer-sheet";
import { offeredWords } from "./vendor-kinds.format";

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

/** How many are offered for the same work, and whom the family chose of them. */
function OfferedPanel({ option, options }: Pick<PartsProps, "option" | "options">) {
  const words = offeredWords(option, options, new Date());
  if (!words) return null;
  return (
    <Panel title={words.title} testID="option-offered">
      <Text className="text-md">{words.text}</Text>
    </Panel>
  );
}

/** What stands beside the vendor: AMPM's own figures and papers for who may read them, its days, and who to ring. */
function Beside({ wedding, option, options }: Omit<PartsProps, "onAsk">) {
  const rights = useVendorOptionPermissions(wedding).rightsOn(option);
  return (
    <>
      <CostPanel wedding={wedding} option={option} />
      <QuotesPanel wedding={wedding} option={option} />
      <VendorPapersPanel wedding={wedding} option={option} />
      <OfferedPanel option={option} options={options} />
      {"days" in option ? <OptionDaysPanel days={option.days} /> : null}
      <OptionTeamParts projectId={wedding.id} option={option} rights={rights} />
      <PriceNote wedding={wedding} option={option} />
    </>
  );
}

/** The vendor, the family's answer, what it brings, its price and what is said of it; and what stands beside them. */
function OptionParts({ wedding, option, options, onAsk }: PartsProps) {
  const rights = useVendorOptionPermissions(wedding).rightsOn(option);
  return (
    <>
      <OptionHeading {...{ wedding, option, rights, onAsk }} />
      <PageColumns
        look="close"
        main={
          <>
            <OptionWork {...{ option, rights, onAsk }} />
            {option.answer ? (
              <OptionAnswerPanel
                projectId={wedding.id}
                optionId={option.id}
                answer={option.answer}
              />
            ) : null}
            <DeliveryPanel wedding={wedding} option={option} />
            <VendorPrice wedding={wedding} option={option} options={options} />
            {rights.canReadTalk ? (
              <OptionTalk
                projectId={wedding.id}
                option={option}
                canWrite={rights.canWriteToFamily}
              />
            ) : null}
          </>
        }
        side={<Beside {...{ wedding, option, options }} />}
      />
    </>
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
