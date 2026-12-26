import { View } from "react-native";

import { useWeddingFeedback } from "@ampm/api-client";
import { formatDay, type WeddingFeedback } from "@ampm/core";
import { cn, Rating, Row, SectionError, Skeleton, Stack, StatusChip, Text } from "@ampm/ui";

import { Panel } from "@/components/panel";

const TITLE = "What the family said";

interface SaidProps {
  readonly item: WeddingFeedback["items"][number];
  readonly isFirst: boolean;
}

function Said({ item, isFirst }: SaidProps) {
  const { id, name, rating, keepDoing, mayQuote, sentAt } = item;
  return (
    <View
      className={cn("gap-2", !isFirst && "border-t border-subtle pt-3")}
      testID={`feedback-${id}`}
    >
      <Row gap={3} justify="between" align="center" wrap>
        <Stack gap={0} className="min-w-36 flex-1">
          <Text weight="bold">{name}</Text>
          <Text tone="muted" className="text-sm">
            {formatDay(sentAt)}
          </Text>
        </Stack>
        <Rating value={rating} on="paper" />
      </Row>
      {keepDoing ? <Text>{`“${keepDoing}”`}</Text> : null}
      <Row>
        <StatusChip
          size="sm"
          tone={mayQuote ? "success" : "neutral"}
          label={mayQuote ? "May be quoted, without names" : "Not to be quoted"}
        />
      </Row>
    </View>
  );
}

/**
 * How it was, in the family's own words (TW-45, D-428): for those on the wedding who read it, and Sales. Whoever quotes it
 * keeps to what the family ticked.
 *
 *   <FamilyFeedbackPanel projectId={wedding.id} />
 */
export function FamilyFeedbackPanel({ projectId }: { readonly projectId: string }) {
  const { data, isError, error, refetch } = useWeddingFeedback(projectId);
  if (isError) return <SectionError title={TITLE} error={error} onRetry={() => void refetch()} />;
  if (!data) return <Skeleton className="h-36 w-full rounded-xl md:rounded-3xl" />;
  return (
    <Panel title={TITLE} testID="closing-feedback">
      {data.items.length === 0 ? (
        <Text tone="muted">
          Nothing yet. The form is on their home in the app, and they are asked once more as you
          close the wedding.
        </Text>
      ) : (
        data.items.map((item, index) => <Said key={item.id} item={item} isFirst={index === 0} />)
      )}
    </Panel>
  );
}
