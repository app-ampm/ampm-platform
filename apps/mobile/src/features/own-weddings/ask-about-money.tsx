import { useClientWeddings } from "@ampm/api-client";
import { Button, Text } from "@ampm/ui";
import { View } from "react-native";

import { kindsFor } from "@/features/requests/ask.format";
import { askHref } from "@/features/requests/requests.format";
import { usePageLink } from "@/navigation/use-page-link";

/**
 * Under the budget: that nothing is added without them, and the way to ask about it (CP-36).
 *
 *   <AskAboutMoney projectId={wedding.id} />
 */
export function AskAboutMoney({ projectId }: { readonly projectId: string }) {
  const link = usePageLink();
  const wedding = useClientWeddings().data?.items.find(({ id }) => id === projectId);
  const kind = "question";
  return (
    <View className="gap-3 md:flex-row md:items-center md:justify-between">
      <Text tone="muted" className="shrink">
        Nothing is added to what you’ve approved without your yes.
      </Text>
      {kindsFor(wedding?.status).includes(kind) ? (
        <Button
          variant="night"
          icon="message"
          {...link(askHref({ weddingId: projectId, kind }))}
          testID="budget-ask"
        >
          Ask about your budget
        </Button>
      ) : null}
    </View>
  );
}
