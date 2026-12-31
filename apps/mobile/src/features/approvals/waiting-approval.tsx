import { View } from "react-native";

import type { ClientApproval } from "@ampm/core";
import { Button, Card, Icon, Row, StatusChip, Text, useLargeText } from "@ampm/ui";

import type { WeddingStop } from "@/features/own-weddings/wedding-stop";

import { dueLabel, othersTurn, versionLine } from "./approvals.format";
import type { AnswerChip } from "./decided.format";
import { RecordPicture } from "./record-picture";
import { useApprovalLink } from "./use-approval-link";
import { useReaderId } from "./use-reader-id";

export interface WaitingApprovalProps {
  readonly approval: ClientApproval;
  /** The soonest, which the gold is for. */
  readonly isFirst: boolean;
  /** Why nothing can be answered on its wedding just now. */
  readonly stop: WeddingStop | null;
  /** The reader's family has more than one wedding, so each says which it is for. */
  readonly hasMany: boolean;
}

interface Waiting {
  readonly line: string;
  readonly chip: AnswerChip;
  readonly spoken: string;
}

/** The day to answer by, or whose turn it is when it isn't the reader's. */
function useWaiting({ approval, isFirst, stop, hasMany }: WaitingApprovalProps): Waiting {
  const readerId = useReaderId();
  const turn = othersTurn(approval, readerId);
  const due = dueLabel(approval.answerBy, new Date());
  const chip: AnswerChip = stop
    ? { label: stop.chip, tone: "neutral" }
    : turn
      ? { label: turn.chip, tone: "warning" }
      : { label: due, tone: isFirst ? "danger" : "info", icon: "clock" };
  const version = versionLine(approval);
  const line = hasMany ? `${approval.wedding.name}. ${version}` : version;
  return { line, chip, spoken: [approval.title, line, chip.label].join(", ") };
}

/** The soonest on a phone (App-Approvals): its picture, the day, and the way to decide. */
export function WaitingHero(props: WaitingApprovalProps) {
  const { approval, stop } = props;
  const { line, chip } = useWaiting(props);
  const link = useApprovalLink()(approval);
  const isTheirs = approval.canDecide && !stop;
  return (
    <Card
      tone="paper"
      padding="none"
      className="overflow-hidden rounded-xl"
      testID={`approval-${approval.id}`}
    >
      <RecordPicture record={approval} className="h-48 w-full" />
      <View className="gap-3.5 p-4.5">
        <Row gap={3} justify="between" align="center" wrap>
          <View className="min-w-36 flex-1">
            <Text variant="heading" accessibilityRole="header" className="text-2xl">
              {approval.title}
            </Text>
            <Text tone="muted">{line}</Text>
          </View>
          <StatusChip {...chip} />
        </Row>
        {link ? (
          <Button
            variant={isTheirs ? "primary" : "secondary"}
            size="lg"
            fullWidth
            {...link}
            accessibilityLabel={`${isTheirs ? "Look and decide" : "Look at it"}, ${approval.title}`}
            testID={`approval-open-${approval.id}`}
          >
            {isTheirs ? "Look and decide" : "Look at it"}
          </Button>
        ) : null}
      </View>
    </Card>
  );
}

/** The others on a phone, a row each. */
export function WaitingRow(props: WaitingApprovalProps) {
  const { approval } = props;
  const { line, chip, spoken } = useWaiting(props);
  const link = useApprovalLink()(approval);
  // Large text runs on instead of being cut: two hotels may share their first word.
  const lines = useLargeText() ? undefined : 2;
  return (
    <Card
      {...link}
      accessibilityLabel={spoken}
      className="min-h-20 flex-row items-center gap-3.5 rounded-xl p-3 pr-4"
      testID={`approval-${approval.id}`}
    >
      <RecordPicture record={approval} className="h-20 w-20 shrink-0 rounded-lg" isSmall />
      <View className="min-w-0 flex-1 gap-1">
        <Text variant="heading" numberOfLines={lines} className="text-xl">
          {approval.title}
        </Text>
        <Text tone="muted" numberOfLines={lines} className="text-md">
          {line}
        </Text>
        <Row>
          <StatusChip {...chip} size="sm" wraps />
        </Row>
      </View>
      {link ? <Icon name="chevron-right" /> : null}
    </Card>
  );
}

/** One of the cards at a desk (Portal-Approvals), the whole of it a way to look and decide. */
export function WaitingCard(props: WaitingApprovalProps) {
  const { approval } = props;
  const { line, chip, spoken } = useWaiting(props);
  const link = useApprovalLink()(approval);
  return (
    <Card
      tone="paper"
      padding="none"
      {...link}
      accessibilityLabel={spoken}
      className="grow overflow-hidden rounded-3xl"
      testID={`approval-${approval.id}`}
    >
      <RecordPicture record={approval} className="h-52 w-full" />
      <View className="grow gap-1 px-6 pb-5 pt-4">
        <Text variant="heading" className="text-2xl">
          {approval.title}
        </Text>
        <Text tone="muted">{line}</Text>
        <Row gap={3} justify="between" align="center" className="mt-auto pt-3">
          <StatusChip {...chip} wraps />
          {link ? <Icon name="arrow-right" /> : null}
        </Row>
      </View>
    </Card>
  );
}
