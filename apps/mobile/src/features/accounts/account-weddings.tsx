import { useRouter } from "expo-router";

import { isFeatureOn, useMe, useStaffAccess, useWeddings } from "@ampm/api-client";
import { WEDDINGS_FEATURE, type WeddingProjectSummary } from "@ampm/core";
import { Button, ListItem, Section, SectionError, Skeleton, Text } from "@ampm/ui";

import { Panel } from "@/components/panel";
import { RowList } from "@/components/row-list";
import { useWeddingPermissions } from "@/features/weddings/use-wedding-permissions";
import {
  weddingDays,
  weddingHref,
  weddingRowSummary,
  weddingStatus,
} from "@/features/weddings/weddings.format";
import { usePageLink } from "@/navigation/use-page-link";

import { StatusMark } from "@/components/status-mark";

const TITLE = "Weddings";
const READ_WEDDINGS = "projects.wedding_projects.read";

/** Their weddings as far as the reader may see them, and the way to a new one for whoever may make it. */
function useClientWeddings(accountId: string) {
  const router = useRouter();
  const isOn = isFeatureOn(useMe().data, WEDDINGS_FEATURE);
  const canRead = useStaffAccess().holds(READ_WEDDINGS) && isOn;
  const { canCreate } = useWeddingPermissions();
  const weddings = useWeddings({ accountId }, { enabled: canRead });
  const start = (): void =>
    router.push({ pathname: "/weddings/new", params: { client: accountId } });
  return { canRead, weddings, start: canCreate ? start : undefined };
}

/** One of their weddings: its name, when and where, and where it stands. */
function WeddingRow({ wedding }: { readonly wedding: WeddingProjectSummary }) {
  const link = usePageLink();
  return (
    <ListItem
      tone="plain"
      title={wedding.name}
      titleLines={2}
      subtitle={[weddingDays(wedding), wedding.destination?.name].filter(Boolean).join(", ")}
      trailing={<StatusMark {...weddingStatus(wedding.status)} />}
      showChevron
      {...link(weddingHref(wedding.id))}
      accessibilityLabel={weddingRowSummary(wedding, new Date())}
      testID={`account-wedding-${wedding.id}`}
    />
  );
}

export interface AccountWeddingsProps {
  readonly accountId: string;
}

/**
 * The weddings AMPM plans for this client, and the way to another for whoever may make it, with the client already
 * chosen (D-344). Only those the reader is on, for a role that sees its own; not there while weddings are switched off,
 * nor before the first one for a reader `StartWedding` asks.
 *
 *   <AccountWeddings accountId={id} />
 */
export function AccountWeddings({ accountId }: AccountWeddingsProps) {
  const { canRead, weddings, start } = useClientWeddings(accountId);
  if (!canRead) return null;
  if (weddings.isError) {
    return <SectionError title={TITLE} error={weddings.error} onRetry={weddings.refetch} />;
  }
  const isNone = !weddings.isPending && weddings.items.length === 0;
  if (isNone && start) return null;
  return (
    <Section
      title={TITLE}
      trailing={
        start && !weddings.isPending ? (
          <Button variant="link" size="sm" onPress={start} testID="account-wedding-new">
            Start a wedding
          </Button>
        ) : undefined
      }
      testID="account-weddings"
    >
      {weddings.isPending ? <Skeleton className="h-17 w-full rounded-md" /> : null}
      {isNone ? (
        <Text tone="muted">None yet. Theirs show here once somebody plans one.</Text>
      ) : null}
      {weddings.items.length > 0 ? (
        <RowList>
          {weddings.items.map((wedding) => (
            <WeddingRow key={wedding.id} wedding={wedding} />
          ))}
        </RowList>
      ) : null}
    </Section>
  );
}

export interface StartWeddingProps extends AccountWeddingsProps {
  /** Something else on the page comes first (a payment to record), so the card is a quiet one. */
  readonly isQuiet?: boolean | undefined;
}

/**
 * The client's first wedding, for whoever may make one (AClient's "Turn this into a wedding?"): the page's one ivory
 * card while there is none yet.
 *
 *   <StartWedding accountId={id} isQuiet={waitsForPayment} />
 */
export function StartWedding({ accountId, isQuiet = false }: StartWeddingProps) {
  const { canRead, weddings, start } = useClientWeddings(accountId);
  if (!canRead || !start || weddings.isError || weddings.isPending) return null;
  if (weddings.items.length > 0) return null;
  return (
    <Panel
      title="Turn this into a wedding?"
      tone={isQuiet ? "paper" : "ivory"}
      testID="account-start-wedding"
    >
      <Text className="text-md">
        If they’d like AMPM to plan it, start the wedding here. The client is already chosen.
      </Text>
      <Button
        variant={isQuiet ? "secondary" : "primary"}
        size="lg"
        fullWidth
        onPress={start}
        className="mt-2"
        testID="account-wedding-new"
      >
        Start a wedding
      </Button>
    </Panel>
  );
}
