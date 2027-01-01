import { useChangeGuestLink, useHouseholdLink, type GuestLinkChange } from "@ampm/api-client";
import { formatDay, type GuestLink } from "@ampm/core";
import { Button, SectionError, Skeleton, Stack, Text } from "@ampm/ui";

import { LinkToCopy } from "@/components/link-to-copy";
import { useSheetChange } from "@/features/weddings/use-sheet-change";

import type { HouseholdChoice } from "./household-pick";

interface MakeProps {
  readonly projectId: string;
  readonly householdId: string;
  /** The one it takes the place of; null for their first. */
  readonly now: GuestLink | null;
}

function MakeButton({ projectId, householdId, now }: MakeProps) {
  const make = useChangeGuestLink(projectId);
  const change = useSheetChange(() => undefined);
  const wanted: GuestLinkChange = now
    ? { what: "replace", id: now.id }
    : { what: "make", link: { scope: "household", householdId } };
  const press = (): void => {
    if (make.isPending) return;
    change(make, wanted, () => ({ title: "Their link is ready", tone: "success" }));
  };
  return (
    <Button
      variant="secondary"
      size="sm"
      className="self-start"
      loading={make.isPending}
      onPress={press}
      testID="household-link-make"
    >
      {now ? "Make a new link" : "Make their link"}
    </Button>
  );
}

export interface HouseholdLinkProps {
  readonly projectId: string;
  readonly household: Pick<HouseholdChoice, "id" | "name">;
}

/**
 * The link a household answers from, to send them: made when they have none, or in place of one that no longer opens.
 * It opens this household's reply to whoever holds it, so it goes to them alone.
 *
 *   {links.canMake ? <HouseholdLink projectId={projectId} household={household} /> : null}
 */
export function HouseholdLink({ projectId, household }: HouseholdLinkProps) {
  const link = useHouseholdLink(projectId, household.id);
  if (link.isError) {
    const retry = (): void => void link.refetch();
    return <SectionError title="Their link" error={link.error} onRetry={retry} />;
  }
  if (link.isPending) return <Skeleton className="h-24 w-full" testID="household-link-loading" />;
  const now = link.data;
  const canSend = now?.state === "open" && now.url !== null;
  return (
    <Stack gap={2.5} testID="household-link-panel">
      <Text weight="semibold" tone="primary">{`A link for ${household.name}`}</Text>
      {canSend && now.url ? (
        <>
          <Text tone="muted" className="text-md">
            {`It opens their reply until ${formatDay(now.opensUntil)}. Send it to them alone.`}
          </Text>
          <LinkToCopy url={now.url} testID="household-link" />
        </>
      ) : (
        <>
          <Text tone="muted" className="text-md">
            {now ? "Theirs no longer opens." : "They have none of their own yet."}
          </Text>
          <MakeButton projectId={projectId} householdId={household.id} now={now} />
        </>
      )}
    </Stack>
  );
}
