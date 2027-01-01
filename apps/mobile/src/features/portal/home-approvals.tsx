import { View } from "react-native";

import { capitalised, countWord, type ClientApproval } from "@ampm/core";
import {
  Card,
  Grid,
  Icon,
  Link,
  ListItem,
  Section,
  Text,
  useLayoutAt,
  type PageLink,
} from "@ampm/ui";

import { RowList } from "@/components/row-list";
import { dueLabel, versionLine } from "@/features/approvals/approvals.format";
import { RecordPicture } from "@/features/approvals/record-picture";
import { useApprovalLink } from "@/features/approvals/use-approval-link";

/** The home shows the soonest few; the rest are on the page of approvals. */
const SHOWN = 4;

/** "Four things need your yes", "One thing needs your yes". */
export const needYourYes = (count: number): string =>
  count === 1
    ? "One thing needs your yes"
    : `${capitalised(countWord(count))} things need your yes`;

interface ApprovalProps {
  readonly approval: ClientApproval;
  readonly page: PageLink | undefined;
}

/** What it is, and the day AMPM asked for an answer by. */
const spokenOf = (approval: ClientApproval): string =>
  [approval.title, versionLine(approval), dueLabel(approval.answerBy, new Date())].join(", ");

/** On a phone: a picture, what it is, and the way to it (AmPortal). */
function ApprovalRow({ approval, page }: ApprovalProps) {
  return (
    <ListItem
      tone="plain"
      {...page}
      title={approval.title}
      titleLines={2}
      subtitle={versionLine(approval)}
      footer={
        <Text weight="semibold" tone="accent" className="text-sm">
          {dueLabel(approval.answerBy, new Date())}
        </Text>
      }
      leading={<RecordPicture record={approval} isSmall className="h-13 w-18 rounded" />}
      trailing={page ? <Icon name="arrow-right" size="sm" tone="accent" /> : undefined}
      accessibilityLabel={spokenOf(approval)}
      testID={`home-approval-${approval.id}`}
    />
  );
}

/** On anything wider: the picture over what it is, the whole of it the way to it (APortal). */
function ApprovalTile({ approval, page }: ApprovalProps) {
  return (
    <Card
      padding="none"
      {...page}
      accessibilityLabel={spokenOf(approval)}
      className="grow overflow-hidden rounded-md"
      testID={`home-approval-${approval.id}`}
    >
      <RecordPicture record={approval} isSmall className="h-48 w-full" />
      {/* The names begin on one line across the row, and the days end on one, however long a name is. */}
      <View className="grow flex-row items-stretch justify-between gap-3 px-5 pb-5 pt-4.5">
        <View className="min-w-0 flex-1 gap-0.5">
          <Text variant="heading" accessibilityRole="none" className="text-2xl">
            {approval.title}
          </Text>
          <Text tone="muted" className="grow text-sm">
            {versionLine(approval)}
          </Text>
          <Text weight="semibold" tone="accent" className="text-sm">
            {dueLabel(approval.answerBy, new Date())}
          </Text>
        </View>
        {page ? <Icon name="arrow-right" size="sm" tone="accent" className="self-end" /> : null}
      </View>
    </Card>
  );
}

export interface HomeApprovalsProps {
  /** What needs the reader's yes, the soonest first; nothing is shown for none. */
  readonly approvals: readonly ClientApproval[];
}

/**
 * What needs the reader's own yes, on a wedding's home (APortal, CP-20, CP-35): how many, the soonest few by their
 * pictures, each opening the page it is answered on, and the way to them all.
 *
 *   <HomeApprovals approvals={mine} />
 */
export function HomeApprovals({ approvals }: HomeApprovalsProps) {
  const linkTo = useApprovalLink();
  const isWide = useLayoutAt("md");
  if (approvals.length === 0) return null;
  const shown = approvals.slice(0, SHOWN);
  const items = shown.map((approval) => ({ approval, page: linkTo(approval) }));
  const all = (
    <Link href="/portal/approvals" variant="standalone" testID="home-approvals-all">
      All approvals
    </Link>
  );
  return (
    <Section
      title={needYourYes(approvals.length)}
      titleClassName="lg:text-5xl"
      trailing={isWide ? all : undefined}
      testID="home-approvals"
    >
      {isWide ? (
        <Grid columns={{ md: 2, lg: Math.max(2, shown.length) }} gap={4}>
          {items.map((item) => (
            <ApprovalTile key={item.approval.id} {...item} />
          ))}
        </Grid>
      ) : (
        <>
          <RowList>
            {items.map((item) => (
              <ApprovalRow key={item.approval.id} {...item} />
            ))}
          </RowList>
          {all}
        </>
      )}
    </Section>
  );
}
