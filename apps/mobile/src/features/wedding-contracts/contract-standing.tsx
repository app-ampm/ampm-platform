import { clientAmount, type WeddingContract } from "@ampm/core";
import { Button, MoneyText, Row, Section, Stack, Text } from "@ampm/ui";

import { StatusMark } from "@/components/status-mark";

import type { ContractHeadingProps } from "./contract-heading";
import { MOVE_LABEL, type ContractMove } from "./contract-moves";
import { contractMark, contractStanding, isWithSupplier } from "./contracts.format";

type ContractStandingProps = Omit<ContractHeadingProps, "wedding">;

/** What the client pays. What AMPM pays a hotel or a vendor is in the box beside this, never here. */
function TheyPay({ contract }: { readonly contract: WeddingContract }) {
  if (isWithSupplier(contract)) return null;
  return (
    <Stack gap={1}>
      <Text variant="label">They pay</Text>
      <MoneyText amount={clientAmount(contract.amount.minor)} variant="title" />
    </Stack>
  );
}

/** Where else it can be moved: signing leads the page's head, and ending comes last. */
function Moves({ rights: { moves }, onAsk }: Omit<ContractStandingProps, "contract">) {
  const others = moves.filter((to) => to !== "signed");
  if (others.length === 0) return null;
  const button = (to: ContractMove) => (
    <Button
      key={to}
      variant={to === "terminated" ? "link" : "secondary"}
      onPress={() => onAsk(to)}
      testID={`contract-move-${to}`}
    >
      {MOVE_LABEL[to]}
    </Button>
  );
  return (
    <Row gap={3} wrap>
      {others.map(button)}
    </Row>
  );
}

/** Where a contract stands and what comes next, with what this person may do about it (D-324). */
export function ContractStanding({ contract, rights, onAsk }: ContractStandingProps) {
  return (
    <Section title="Where it stands" testID="contract-standing">
      <Stack gap={4.5}>
        <TheyPay contract={contract} />
        <Stack gap={1.5}>
          <StatusMark
            {...contractMark({ status: contract.status, signedAt: null }, new Date())}
            testID="contract-status"
          />
          <Text>{contractStanding(contract)}</Text>
        </Stack>
        <Moves rights={rights} onAsk={onAsk} />
      </Stack>
    </Section>
  );
}
