import { useRouter } from "expo-router";

import { isFeatureOn, useMe, useStaffAccess, useWeddings } from "@ampm/api-client";
import { WEDDINGS_FEATURE, type WeddingProjectSummary } from "@ampm/core";
import { Button, ListItem, SectionError, Skeleton, StatusChip, Text } from "@ampm/ui";

import { Panel } from "@/components/panel";
import { useWeddingPermissions } from "@/features/weddings/use-wedding-permissions";
import {
  weddingDays,
  weddingHref,
  weddingRowSummary,
  weddingStatus,
} from "@/features/weddings/weddings.format";
import { usePageLink } from "@/navigation/use-page-link";

const TITLE = "Weddings";
const READ_WEDDINGS = "projects.wedding_projects.read";

/** One of their weddings: its name, when and where, and where it stands. */
function WeddingRow({
  wedding,
  isFirst,
}: {
  readonly wedding: WeddingProjectSummary;
  readonly isFirst: boolean;
}) {
  const link = usePageLink();
  const { label, tone } = weddingStatus(wedding.status);
  return (
    <ListItem
      tone="plain"
      title={wedding.name}
      titleLines={2}
      subtitle={[weddingDays(wedding), wedding.destination?.name].filter(Boolean).join(", ")}
      trailing={<StatusChip label={label} tone={tone} size="sm" />}
      showChevron
      {...link(weddingHref(wedding.id))}
      accessibilityLabel={weddingRowSummary(wedding, new Date())}
      className={isFirst ? "border-t-0" : undefined}
      testID={`account-wedding-${wedding.id}`}
    />
  );
}

/**
 * The weddings AMPM plans for this client, and the way to a new one for whoever may make it, with the client already
 * chosen (Admin-Account, D-344). Only those the reader is on, for a role that sees its own; not there while weddings are
 * switched off.
 *
 *   <AccountWeddings accountId={id} />
 */
export function AccountWeddings({ accountId }: { readonly accountId: string }) {
  const router = useRouter();
  const isOn = isFeatureOn(useMe().data, WEDDINGS_FEATURE);
  const canRead = useStaffAccess().holds(READ_WEDDINGS) && isOn;
  const { canCreate } = useWeddingPermissions();
  const weddings = useWeddings({ accountId }, { enabled: canRead });
  if (!canRead) return null;
  if (weddings.isError) {
    return <SectionError title={TITLE} error={weddings.error} onRetry={weddings.refetch} />;
  }
  const plan = (): void =>
    router.push({ pathname: "/weddings/new", params: { client: accountId } });
  return (
    <Panel
      title={TITLE}
      trailing={
        canCreate ? (
          <Button
            variant="secondary"
            size="sm"
            icon="plus"
            onPress={plan}
            testID="account-wedding-new"
          >
            New wedding
          </Button>
        ) : undefined
      }
      testID="account-weddings"
    >
      {weddings.isPending ? <Skeleton className="h-16 w-full" /> : null}
      {!weddings.isPending && weddings.items.length === 0 ? (
        <Text tone="muted">None yet. Theirs show here once somebody plans one.</Text>
      ) : null}
      {weddings.items.map((wedding, index) => (
        <WeddingRow key={wedding.id} wedding={wedding} isFirst={index === 0} />
      ))}
    </Panel>
  );
}
