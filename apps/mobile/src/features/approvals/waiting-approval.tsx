import { View } from "react-native";

import type { ClientApproval } from "@ampm/core";
import {
  Button,
  Card,
  cn,
  Icon,
  ListItem,
  PhotoHero,
  Row,
  Text,
  useLargeText,
  useLayoutAt,
} from "@ampm/ui";

import { Panel } from "@/components/panel";
import { StatusMark } from "@/components/status-mark";

import { ApprovalRow } from "./approval-row";
import { decideNote } from "./approvals.format";
import { RecordPicture } from "./record-picture";
import { useApprovalLink } from "./use-approval-link";
import { useReaderId } from "./use-reader-id";
import { useWaitingWords, type WaitingApprovalProps } from "./use-waiting-words";

export type { WaitingApprovalProps } from "./use-waiting-words";

/** The way to the page it is answered on: the page's one filled button while the answer is the reader's. */
function LookButton(props: WaitingApprovalProps & { readonly className?: string }) {
  const { approval, className } = props;
  const { isYours } = useWaitingWords(props);
  const link = useApprovalLink()(approval);
  if (!link) return null;
  const words = isYours ? "Look and decide" : "Look at it";
  return (
    <Button
      variant={isYours ? "primary" : "secondary"}
      size="lg"
      {...link}
      accessibilityLabel={`${words}, ${approval.title}`}
      className={className}
      testID={`approval-open-${approval.id}`}
    >
      {words}
    </Button>
  );
}

/** Whether there is anything to see of it: a menu and an invitation are always shown by a photograph. */
const isPictured = ({ recordType, pictureUrl }: ClientApproval): boolean =>
  pictureUrl !== null || recordType === "menu_version" || recordType === "invitation_version";

interface NamedProps extends WaitingApprovalProps {
  /** Height and gutters while it has a picture; without one the panel is as tall as the words. */
  readonly className: string;
}

/** Its picture with its name at the foot, or the name alone on a panel. */
function Pictured({ className, ...props }: NamedProps) {
  const { approval } = props;
  const { line } = useWaitingWords(props);
  const words = (
    <>
      <Text variant="heading" className="text-4xl md:text-5xl">
        {approval.title}
      </Text>
      <Text tone="primary" className="text-md">
        {line}
      </Text>
    </>
  );
  if (!isPictured(approval))
    return (
      <View className={cn("bg-surface-elevated pt-6", className, "min-h-0 lg:min-h-0")}>
        {words}
      </View>
    );
  return (
    <PhotoHero
      photo={{ picture: <RecordPicture record={approval} className="h-full w-full" /> }}
      fade="card"
      className={className}
    >
      {words}
    </PhotoHero>
  );
}

/** The soonest on a phone: its picture, the day, and the way to decide. */
export function WaitingHero(props: WaitingApprovalProps) {
  const { approval } = props;
  const { chip } = useWaitingWords(props);
  return (
    <Card padding="none" className="overflow-hidden rounded-md" testID={`approval-${approval.id}`}>
      <Pictured {...props} className="min-h-72 px-5 pb-4" />
      <View className="gap-4 px-5 pb-5">
        <StatusMark {...chip} />
        <LookButton {...props} className="self-stretch" />
      </View>
    </Card>
  );
}

/** The others on a phone and a tablet, a row each. */
export function WaitingRow(props: WaitingApprovalProps) {
  const { approval } = props;
  const { line, chip, spoken } = useWaitingWords(props);
  const link = useApprovalLink()(approval);
  const isWide = useLayoutAt("md");
  const words = <StatusMark {...chip} />;
  // Large text runs on instead of being cut: two hotels may share their first word.
  const isLarge = useLargeText();
  return (
    <ListItem
      tone="plain"
      {...link}
      title={approval.title}
      titleLines={isLarge ? undefined : 3}
      subtitle={line}
      subtitleLines={isLarge ? undefined : 2}
      leading={
        <RecordPicture record={approval} isSmall className="h-13 w-16 rounded md:h-15.5 md:w-21" />
      }
      footer={isWide ? undefined : words}
      trailing={
        <Row gap={3} align="center">
          {isWide ? words : null}
          {link ? <Icon name="arrow-right" size="sm" tone="accent" /> : null}
        </Row>
      }
      accessibilityLabel={spoken}
      testID={`approval-${approval.id}`}
    />
  );
}

/** One of those that wait in the list at a desk. */
export function WaitingSideRow({
  isShown,
  ...props
}: WaitingApprovalProps & { readonly isShown: boolean }) {
  const { approval } = props;
  const { line, chip } = useWaitingWords(props);
  return (
    <ApprovalRow
      {...{ line, chip, isShown }}
      title={approval.title}
      link={useApprovalLink()(approval)}
      testID={`approval-${approval.id}`}
    />
  );
}

/** What is asked about it and by when, on ivory while the answer is the reader's; whose it is where it isn't. */
function Decision(props: WaitingApprovalProps) {
  const { approval, stop } = props;
  const readerId = useReaderId();
  const { turn, isYours } = useWaitingWords(props);
  const title = isYours
    ? "Your decision"
    : stop
      ? "Nothing to answer just now"
      : (turn?.title ?? "Nothing to answer just now");
  const words = isYours
    ? decideNote(approval, readerId, new Date())
    : stop
      ? "You can still read all of it."
      : (turn?.message ?? "You can still read all of it.");
  return (
    <Panel tone={isYours ? "ivory" : "paper"} title={title} testID="approval-decision">
      <View className="gap-5 lg:flex-row lg:items-center lg:justify-between lg:gap-9">
        <Text className="text-md lg:min-w-0 lg:flex-1">{words}</Text>
        <LookButton {...props} />
      </View>
    </Panel>
  );
}

/**
 * The soonest from 768 (AApprovals): large with its name on it, and under it by when to answer and the way to the page
 * where it is looked at and answered.
 *
 *   <WaitingShown approval={first} stop={null} hasMany={false} />
 */
export function WaitingShown(props: WaitingApprovalProps) {
  return (
    <View className="gap-4" testID="approval-shown">
      <Pictured {...props} className="min-h-96 rounded-md px-7 pb-6 lg:min-h-112" />
      <Decision {...props} />
    </View>
  );
}
