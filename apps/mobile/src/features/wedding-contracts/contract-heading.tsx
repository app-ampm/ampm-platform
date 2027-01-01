import type { WeddingContract, WeddingProjectStaffView } from "@ampm/core";
import { Button } from "@ampm/ui";

import { WeddingHead } from "@/features/weddings/wedding-head";

import { MOVE_LABEL, type ContractMove } from "./contract-moves";
import { contractDays, otherSide } from "./contracts.format";
import type { ContractRights } from "./use-contract-permissions";

/** What one of the page's buttons opens. */
export type ContractAsking = "edit" | ContractMove;

export interface ContractHeadingProps {
  readonly wedding: WeddingProjectStaffView;
  readonly contract: WeddingContract;
  readonly rights: ContractRights;
  readonly onAsk: (asking: ContractAsking) => void;
}

/** Change it, and mark it as signed once it can be: that leads the page. */
function Actions({ rights: { moves }, onAsk }: Pick<ContractHeadingProps, "rights" | "onAsk">) {
  return (
    <>
      <Button variant="secondary" onPress={() => onAsk("edit")} testID="contract-edit">
        Edit
      </Button>
      {moves.includes("signed") ? (
        <Button icon="check" onPress={() => onAsk("signed")} testID="contract-move-signed">
          {MOVE_LABEL.signed}
        </Button>
      ) : null}
    </>
  );
}

/** The top of one contract (D-324): what it is for, who it is with and the days it runs over. */
export function ContractHeading({ wedding, contract, rights, onAsk }: ContractHeadingProps) {
  return (
    <WeddingHead
      wedding={wedding}
      section="contracts"
      record={contract.title}
      line={[`With ${otherSide(contract)}`, contractDays(contract)].filter(Boolean).join(". ")}
      actions={rights.canEdit ? <Actions rights={rights} onAsk={onAsk} /> : undefined}
    />
  );
}
