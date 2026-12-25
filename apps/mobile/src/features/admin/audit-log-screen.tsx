import { use, useMemo, useState, type ReactNode } from "react";
import type { UseQueryResult } from "@tanstack/react-query";

import { useAuditEvents } from "@ampm/api-client";
import {
  isoDateTimeFromDate,
  type AuditEventPage,
  type AuditEventView,
  type AuditExportQuery,
} from "@ampm/core";
import { Button, EmptyState, QueryErrorState, Screen, Stack, Text, useLayoutAt } from "@ampm/ui";

import { useGoToSignIn } from "@/navigation/sign-in";
import { TeamLookContext } from "@/navigation/team-look";

import { AuditEventDetailSheet } from "./audit-event-detail-sheet";
import { AuditEventsTable } from "./audit-events-table";
import { AuditFilters, AuditPicks, WHOLE_HISTORY, type AuditNarrowing } from "./audit-filters";
import { auditViewFilter, type AuditPeople } from "./audit-log.format";
import { RowsLoading } from "./rows-loading";
import { SettingsHeader } from "./settings-header";
import { useAuditCsvExport } from "./use-audit-csv-export";
import { useAuditPeople } from "./use-audit-people";

/** What the list and the download ask for; the last day of the range is in it to its end. */
function auditFilters({ range, view, person }: AuditNarrowing): AuditExportQuery {
  return {
    actorUserId: person ?? undefined,
    from: range.from ? isoDateTimeFromDate(range.from) : undefined,
    to: range.to ? `${range.to}T23:59:59.999Z` : undefined,
    ...auditViewFilter(view),
  };
}

interface BodyProps {
  readonly events: UseQueryResult<AuditEventPage>;
  /** Whether the history is narrowed: an empty answer then says so. */
  readonly isNarrowed: boolean;
  readonly people: AuditPeople;
  readonly onOpen: (event: AuditEventView) => void;
}

function AuditBody({ events, isNarrowed, people, onOpen }: BodyProps) {
  const goToSignIn = useGoToSignIn();
  if (events.isPending) return <RowsLoading testID="audit-loading" />;
  if (events.isError) {
    return (
      <QueryErrorState
        error={events.error}
        onRetry={() => void events.refetch()}
        onSignIn={goToSignIn}
        signIn={{
          title: "Sign in to see the history",
          description: "Your session has ended. Sign in again to continue.",
        }}
      />
    );
  }
  if (events.data.items.length === 0 && isNarrowed) {
    return (
      <EmptyState
        title="Nothing matches"
        description="Try another person, other dates or Everything."
      />
    );
  }
  if (events.data.items.length === 0) {
    return (
      <EmptyState
        title="Nothing here yet"
        description="What people change, open or download shows here as it happens."
      />
    );
  }
  return (
    <Stack gap={4.5}>
      <AuditEventsTable events={events.data.items} people={people} onOpen={onOpen} />
      {events.data.nextCursor ? (
        <Text tone="muted">
          {`These are the newest ${events.data.items.length}. Choose dates, or download, for the rest.`}
        </Text>
      ) : null}
    </Stack>
  );
}

interface DownloadButtonProps {
  readonly isPending: boolean;
  readonly onPress: () => void;
}

/** The history as a file, as it is narrowed: a round button beside the title on a phone in the team's new look. */
function DownloadButton({ isPending, onPress }: DownloadButtonProps) {
  const isNewLook = use(TeamLookContext) !== null;
  const isWide = useLayoutAt("md");
  const shared = { icon: "download", loading: isPending, onPress, testID: "audit-export" } as const;
  if (isNewLook && !isWide) {
    return <Button {...shared} variant="night" size="sm" accessibilityLabel="Download" />;
  }
  return (
    <Button {...shared} variant="secondary">
      Download
    </Button>
  );
}

export interface AuditLogScreenProps {
  /** The app's tab bar (the route supplies it); the screen keeps room for it at the end. */
  readonly tabBar?: ReactNode;
}

/**
 * The history (Admin-History, TW-96): everything anyone changed, opened or downloaded, newest first,
 * narrowed by what they did, by whom and by dates, and downloaded as it is narrowed. Only the Super Admin
 * reads it, and nobody can change it. A row opens the whole record, and from there everything that person
 * did.
 *
 *   <AuditLogScreen tabBar={<AppTabBar />} />
 */
export function AuditLogScreen({ tabBar }: AuditLogScreenProps) {
  const isNewLook = use(TeamLookContext) !== null;
  const [narrowing, setNarrowing] = useState<AuditNarrowing>(WHOLE_HISTORY);
  const narrow = (patch: Partial<AuditNarrowing>): void =>
    setNarrowing((prev) => ({ ...prev, ...patch }));
  const filters = useMemo(() => auditFilters(narrowing), [narrowing]);
  const events = useAuditEvents(filters);
  const people = useAuditPeople();
  const csv = useAuditCsvExport(filters);
  const [selected, setSelected] = useState<AuditEventView | null>(null);
  const header = (
    <SettingsHeader
      title="History"
      subtitle="Everything anyone changed, opened or downloaded. Nobody can edit it."
      actions={<DownloadButton isPending={csv.pending} onPress={csv.run} />}
      picks={<AuditPicks value={narrowing} people={people} onChange={narrow} />}
    />
  );
  return (
    <Screen width="wide" tabBar={tabBar} header={header}>
      <Stack gap={4.5}>
        {isNewLook ? null : <AuditFilters value={narrowing} people={people} onChange={narrow} />}
        <AuditBody
          events={events}
          isNarrowed={Object.values(filters).some((filter) => filter !== undefined)}
          people={people}
          onOpen={setSelected}
        />
      </Stack>
      <AuditEventDetailSheet
        event={selected}
        people={people}
        onClose={() => setSelected(null)}
        onPerson={(person) => {
          setSelected(null);
          setNarrowing({ ...WHOLE_HISTORY, person });
        }}
      />
    </Screen>
  );
}
