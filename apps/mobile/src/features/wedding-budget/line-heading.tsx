import { clientAmount, type BudgetLineInternalView, type Money } from "@ampm/core";
import {
  Button,
  Callout,
  Card,
  MoneyText,
  Row,
  Stack,
  StatusChip,
  Text,
  type IconName,
} from "@ampm/ui";

import { teamRequestHref } from "@/features/wedding-requests/queue.format";
import { usePageLink } from "@/navigation/use-page-link";

import { WHOLE_WEDDING, lineChip, shiftText } from "./budget.format";
import { promisedWords, standingWords } from "./budget-line.format";
import type { LineAsking } from "./line-sheets";
import type { LineRights } from "./use-budget-permissions";

interface LineHeadingProps {
  readonly line: BudgetLineInternalView;
  readonly rights: LineRights;
  readonly onAsk: (asking: LineAsking) => void;
}

interface LineButton {
  readonly asking: LineAsking;
  readonly may: Exclude<
    keyof LineRights,
    "canEditCost" | "canChooseSide" | "readsCost" | "readsSpent" | "canAddSpent" | "canCorrectSpent"
  >;
  readonly label: string;
  readonly icon?: IconName;
  readonly variant: "highlight" | "secondary" | "ghost";
}

/** What can be done with a line, asking the family first and taking it off last. */
const BUTTONS: readonly LineButton[] = [
  { asking: "ask", may: "canAsk", label: "Ask the family", icon: "send", variant: "highlight" },
  {
    asking: "take_back",
    may: "canTakeBack",
    label: "Take the question back",
    icon: "undo",
    variant: "secondary",
  },
  { asking: "edit", may: "canEdit", label: "Edit", icon: "edit", variant: "secondary" },
  {
    asking: "correct",
    may: "canCorrect",
    label: "Correct the amount",
    icon: "rupee",
    variant: "secondary",
  },
  { asking: "show", may: "canShow", label: "Show the family", icon: "eye", variant: "secondary" },
  {
    asking: "hide",
    may: "canHide",
    label: "Keep it to the team",
    icon: "eye-off",
    variant: "secondary",
  },
  { asking: "remove", may: "canRemove", label: "Take it off", variant: "ghost" },
];

interface FigureProps {
  readonly label: string;
  readonly amount: Money | null;
  readonly none: string;
}

function Figure({ label, amount, none }: FigureProps) {
  return (
    <Stack className="min-w-36">
      <Text variant="label" tone="muted">
        {label}
      </Text>
      {amount ? (
        <MoneyText amount={clientAmount(amount.minor)} variant="title" />
      ) : (
        <Text variant="title" accessibilityRole="text" tone="muted">
          {none}
        </Text>
      )}
    </Stack>
  );
}

/** What we said yes to at the family's own request, until they approve the amount that comes of it (D-327). */
function Promised({ line }: Pick<LineHeadingProps, "line">) {
  const link = usePageLink();
  return line.promised.map(({ requestId, number, amount }) => (
    <Callout
      key={requestId}
      kind="info"
      title={`We said yes to ${shiftText(amount)}`}
      action={{ label: `See request ${number}`, ...link(teamRequestHref(requestId)) }}
      testID="budget-line-promised"
    >
      {promisedWords(line)}
    </Callout>
  ));
}

/** What there is to press: asking leads until they have agreed an amount, and is one of several after. */
function Buttons({ line, rights, onAsk }: LineHeadingProps) {
  const open = BUTTONS.filter(({ may }) => rights[may]);
  if (open.length === 0) return null;
  return (
    <Row gap={2.5} wrap>
      {open.map(({ asking, label, icon, variant }) => (
        <Button
          key={asking}
          variant={asking === "ask" && line.approved ? "secondary" : variant}
          icon={icon}
          onPress={() => onAsk(asking)}
          testID={`budget-line-${asking.replace("_", "-")}`}
        >
          {label}
        </Button>
      ))}
    </Row>
  );
}

/**
 * One line on a paper card (TW-37): what it is and is for, what is planned and approved, where it stands with
 * the family, and what this person may do about it.
 */
export function LineHeading({ line, ...actions }: LineHeadingProps) {
  const { title, category, function: at, description, estimate, approved } = line;
  return (
    <Card tone="paper" className="gap-4 rounded-xl p-4.5 md:rounded-3xl md:px-7 md:py-6">
      <Stack gap={1.5}>
        <Text variant="title" accessibilityRole="header">
          {title}
        </Text>
        <Text tone="muted">{`${category.name}. ${at?.name ?? WHOLE_WEDDING}`}</Text>
        <Row>
          <StatusChip {...lineChip(line)} testID="budget-line-status" />
        </Row>
      </Stack>
      <Row gap={6} align="start" wrap testID="budget-line-amounts">
        <Figure label="Planned" amount={estimate} none="No amount yet" />
        <Figure label="Approved" amount={approved} none="Not yet" />
      </Row>
      <Text>{standingWords(line, new Date())}</Text>
      <Promised line={line} />
      {description ? <Text tone="muted">{description}</Text> : null}
      <Buttons line={line} {...actions} />
    </Card>
  );
}
