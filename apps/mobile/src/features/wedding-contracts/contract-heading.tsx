import type { WeddingContract } from "@ampm/core";
import { Button, Card, Row, Stack, Text } from "@ampm/ui";

import { ContractMarks } from "./contract-marks";
import { MOVE_LABEL, type ContractMove } from "./contract-moves";
import { contractDays, contractStanding, otherSide } from "./contracts.format";
import type { ContractRights } from "./use-contract-permissions";

/** What one of the page's buttons opens. */
export type ContractAsking = "edit" | ContractMove;

export interface ContractHeadingProps {
  readonly contract: WeddingContract;
  readonly rights: ContractRights;
  readonly onAsk: (asking: ContractAsking) => void;
}

/** What there is to press: signing leads once it can be, and ending comes last. */
function Buttons({ rights: { canEdit, moves }, onAsk }: Omit<ContractHeadingProps, "contract">) {
  const button = (to: ContractMove) => (
    <Button
      key={to}
      variant={to === "signed" ? "highlight" : to === "terminated" ? "ghost" : "secondary"}
      icon={to === "signed" ? "check" : undefined}
      onPress={() => onAsk(to)}
      testID={`contract-move-${to}`}
    >
      {MOVE_LABEL[to]}
    </Button>
  );
  if (!canEdit) return null;
  return (
    <Row gap={2.5} wrap>
      {moves.filter((to) => to !== "terminated").map(button)}
      <Button variant="secondary" icon="edit" onPress={() => onAsk("edit")} testID="contract-edit">
        Edit
      </Button>
      {moves.filter((to) => to === "terminated").map(button)}
    </Row>
  );
}

/**
 * One contract on a paper card (D-324): what it is for and who it is with, what it comes to, the days it runs
 * over, where it stands, and what this person may do about it.
 */
export function ContractHeading({ contract, ...actions }: ContractHeadingProps) {
  const days = contractDays(contract);
  return (
    <Card tone="paper" className="gap-4 rounded-xl p-4.5 md:rounded-3xl md:px-7 md:py-6">
      <Stack gap={1.5}>
        <Text variant="title" accessibilityRole="header">
          {contract.title}
        </Text>
        <Text tone="muted">{[`With ${otherSide(contract)}`, days].filter(Boolean).join(". ")}</Text>
        <ContractMarks contract={contract} />
      </Stack>
      <Text>{contractStanding(contract)}</Text>
      <Buttons {...actions} />
    </Card>
  );
}
