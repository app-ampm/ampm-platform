import { View } from "react-native";

import { useWeddingFeedback } from "@ampm/api-client";
import { formatDay, type WeddingFeedback } from "@ampm/core";
import { cn, SectionError, Skeleton, Text } from "@ampm/ui";

import { Panel } from "@/components/panel";

const TITLE = "What the family said";
const OUT_OF = 5;

interface SaidProps {
  readonly item: WeddingFeedback["items"][number];
  readonly isFirst: boolean;
}

/** Their words, what they gave it, and whether AMPM may say so elsewhere. */
function Said({ item, isFirst }: SaidProps) {
  const { id, name, rating, keepDoing, mayQuote, sentAt } = item;
  const quoting = mayQuote ? "We may quote it, without names." : "Not to be quoted.";
  return (
    <View
      className={cn("gap-1.5", !isFirst && "border-t border-subtle pt-3.5")}
      testID={`feedback-${id}`}
    >
      {keepDoing ? <Text tone="primary">{`“${keepDoing}”`}</Text> : null}
      <Text className="text-sm">{`${rating} of ${OUT_OF}. ${quoting}`}</Text>
      <Text tone="muted" className="text-sm">{`${name}, ${formatDay(sentAt)}`}</Text>
    </View>
  );
}

/**
 * How it was, in the family's own words (AClosing, TW-45, D-428): for those on the wedding who read it, and Sales. Whoever quotes it
 * keeps to what the family ticked.
 *
 *   <FamilyFeedbackPanel projectId={wedding.id} />
 */
export function FamilyFeedbackPanel({ projectId }: { readonly projectId: string }) {
  const { data, isError, error, refetch } = useWeddingFeedback(projectId);
  if (isError) return <SectionError title={TITLE} error={error} onRetry={() => void refetch()} />;
  if (!data) return <Skeleton className="h-36 w-full rounded-md" />;
  return (
    <Panel title={TITLE} testID="closing-feedback">
      {data.items.length === 0 ? (
        <Text className="text-md">
          Nothing yet. The form is on their home in the app, and they are asked once more as you
          close the wedding.
        </Text>
      ) : (
        data.items.map((item, index) => <Said key={item.id} item={item} isFirst={index === 0} />)
      )}
    </Panel>
  );
}
