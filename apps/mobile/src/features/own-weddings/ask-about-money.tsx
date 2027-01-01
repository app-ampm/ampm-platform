import { useClientWeddings } from "@ampm/api-client";
import { Button, Text } from "@ampm/ui";

import { NotePanel } from "@/components/note-panel";
import { Panel } from "@/components/panel";
import { kindsFor } from "@/features/requests/ask.format";
import { askHref } from "@/features/requests/requests.format";
import { usePageLink } from "@/navigation/use-page-link";

const TITLE = "A question about this?";
const PROMISE = "Nothing is added to what you’ve approved without your yes.";

export interface AskAboutMoneyProps {
  readonly projectId: string;
  /** The page's one card to act on, where nothing else on it waits for them (ABudgetLine). */
  readonly isMain?: boolean | undefined;
}

/**
 * Beside the budget: that nothing is added without them, and the way to ask about it (CP-36). A wedding that takes no
 * questions has the words alone.
 *
 *   <AskAboutMoney projectId={wedding.id} />
 */
export function AskAboutMoney({ projectId, isMain = false }: AskAboutMoneyProps) {
  const link = usePageLink();
  const wedding = useClientWeddings().data?.items.find(({ id }) => id === projectId);
  const kind = "question";
  const canAsk = kindsFor(wedding?.status).includes(kind);
  const ask = canAsk ? (
    <Button
      variant={isMain ? "primary" : "secondary"}
      {...(isMain ? { size: "lg", fullWidth: true } : {})}
      {...link(askHref({ weddingId: projectId, kind }))}
      testID="budget-ask"
    >
      Ask about your budget
    </Button>
  ) : null;
  if (isMain && canAsk)
    return (
      <Panel title={TITLE} tone="ivory">
        <Text className="pb-2 text-md">{PROMISE}</Text>
        {ask}
      </Panel>
    );
  return (
    <NotePanel icon="message" title={TITLE} text={PROMISE}>
      {ask}
    </NotePanel>
  );
}
