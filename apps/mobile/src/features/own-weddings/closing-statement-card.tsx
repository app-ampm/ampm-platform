import {
  isFeatureOn,
  useClientWeddings,
  useClosingStatement,
  useClosingStatementLink,
  useMe,
} from "@ampm/api-client";
import { WEDDING_DAY_FEATURE, type WeddingProjectStatus } from "@ampm/core";
import { Button, Card, Stack, Text } from "@ampm/ui";

import { useOpenLink } from "@/features/hotels-admin/use-open-link";

/** A wedding that is over; until then there is no account to ask for. */
const OVER: readonly WeddingProjectStatus[] = ["closure", "closed"];

function OpenStatement({ projectId }: { readonly projectId: string }) {
  const link = useClosingStatementLink(projectId);
  const open = useOpenLink(link.isPending, (callbacks) => link.mutate(undefined, callbacks));
  return (
    <Button
      variant="secondary"
      icon="download"
      loading={link.isPending}
      onPress={open}
      accessibilityLabel="Open your closing statement, as a PDF"
      testID="closing-statement-open"
    >
      Open the statement
    </Button>
  );
}

/**
 * Once AMPM has settled a wedding's account, the family's statement of it: every invoice and every payment (CP-24, D-426).
 * Nothing stands here before that, nor when it can't be told: the page is about their budget.
 *
 *   <ClosingStatementCard projectId={wedding.id} />
 */
export function ClosingStatementCard({ projectId }: { readonly projectId: string }) {
  const isOn = isFeatureOn(useMe().data, WEDDING_DAY_FEATURE);
  const wedding = useClientWeddings().data?.items.find(({ id }) => id === projectId);
  const isOver = wedding !== undefined && OVER.includes(wedding.status);
  const statement = useClosingStatement(projectId, { enabled: isOn && isOver });
  if (!isOn || !isOver || !statement.data?.isReady) return null;
  return (
    <Card className="gap-3 rounded-xl p-4.5 md:rounded-3xl md:p-7" testID="closing-statement">
      <Stack gap={1}>
        <Text variant="heading" accessibilityRole="header">
          Your closing statement is ready
        </Text>
        <Text tone="muted">Every invoice you had from AMPM and every payment you made.</Text>
      </Stack>
      <OpenStatement projectId={projectId} />
    </Card>
  );
}
