import { useMemo, useState, type ReactNode } from "react";
import type { UseQueryResult } from "@tanstack/react-query";

import { useAuditEvents } from "@ampm/api-client";
import { isoDateTimeFromDate, type AuditEventPage, type AuditExportQuery } from "@ampm/core";
import { Button, EmptyState, QueryErrorState, Screen, Stack, Text } from "@ampm/ui";

import { NotePanel } from "@/components/note-panel";
import { useGoToSignIn } from "@/navigation/sign-in";

import { AuditEventDetailSheet } from "./audit-event-detail-sheet";
import { AuditEventPanel } from "./audit-event-panel";
import { AuditEventsTable } from "./audit-events-table";
import { AuditPicks, WHOLE_HISTORY, type AuditNarrowing } from "./audit-filters";
import { auditViewFilter, type AuditPeople } from "./audit-log.format";
import { RecordColumns, usePickedRecord } from "./record-columns";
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

interface HistoryProps {
  readonly page: AuditEventPage;
  readonly people: AuditPeople;
  /** Shows everything one person did. */
  readonly onPerson: (userId: string) => void;
}

/** True of the whole history: the database refuses a change to it, and what is secret was never written down. */
function NobodyCanEdit() {
  return (
    <NotePanel
      icon="lock"
      title="Nobody can edit this"
      text="Not even a Super Admin. Passwords and ID numbers are never shown."
    />
  );
}

/** What happened, with the open event beside it, or on a sheet where there is no room for both. */
function History({ page, people, onPerson }: HistoryProps) {
  const { beside, onSheet, pick, openSheet, closeSheet } = usePickedRecord(page.items);
  const { length } = page.items;
  return (
    <>
      <RecordColumns
        beside={
          beside ? (
            <AuditEventPanel
              event={beside}
              people={people}
              onWhole={() => openSheet(beside)}
              onPerson={onPerson}
            />
          ) : null
        }
        note={<NobodyCanEdit />}
      >
        <Stack gap={4.5}>
          <AuditEventsTable events={page.items} people={people} onOpen={pick} openId={beside?.id} />
          {page.nextCursor ? (
            <Text tone="muted">
              {`These are the newest ${length}. Choose dates, or download, for the rest.`}
            </Text>
          ) : null}
        </Stack>
      </RecordColumns>
      <AuditEventDetailSheet
        event={onSheet}
        people={people}
        onClose={closeSheet}
        onPerson={(person) => {
          closeSheet();
          onPerson(person);
        }}
      />
    </>
  );
}

interface BodyProps extends Pick<HistoryProps, "people" | "onPerson"> {
  readonly events: UseQueryResult<AuditEventPage>;
  /** Whether the history is narrowed: an empty answer then says so. */
  readonly isNarrowed: boolean;
}

function AuditBody({ events, isNarrowed, people, onPerson }: BodyProps) {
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
  if (events.data.items.length === 0) {
    return isNarrowed ? (
      <EmptyState
        reason="noMatch"
        title="Nothing matches"
        description="Try another person, other dates or Everything."
      />
    ) : (
      <EmptyState
        title="Nothing here yet"
        description="What people change, open or download shows here as it happens."
      />
    );
  }
  return <History page={events.data} people={people} onPerson={onPerson} />;
}

interface DownloadButtonProps {
  readonly isPending: boolean;
  readonly onPress: () => void;
}

/** The history as a file, as it is narrowed. */
function DownloadButton({ isPending, onPress }: DownloadButtonProps) {
  return (
    <Button
      variant="secondary"
      icon="download"
      loading={isPending}
      onPress={onPress}
      testID="audit-export"
    >
      Download
    </Button>
  );
}

export interface AuditLogScreenProps {
  /** The app's tab bar (the route supplies it); the screen keeps room for it at the end. */
  readonly tabBar?: ReactNode;
}

/**
 * The history (AHistory, TW-96): everything anyone changed, opened or downloaded, newest first, narrowed by what they
 * did, by whom and by dates, and downloaded as it is narrowed. Only the Super Admin reads it, and nobody can change it.
 * A row opens the event: who, when, and what it was before and after. From there it is one press to the record as it was
 * kept, and one to everything that person did.
 *
 *   <AuditLogScreen tabBar={<AppTabBar />} />
 */
export function AuditLogScreen({ tabBar }: AuditLogScreenProps) {
  const [narrowing, setNarrowing] = useState<AuditNarrowing>(WHOLE_HISTORY);
  const filters = useMemo(() => auditFilters(narrowing), [narrowing]);
  const events = useAuditEvents(filters);
  const people = useAuditPeople();
  const csv = useAuditCsvExport(filters);
  const header = (
    <SettingsHeader
      title="History"
      subtitle="Everything anyone changed, opened or downloaded"
      actions={<DownloadButton isPending={csv.pending} onPress={csv.run} />}
      picks={
        <AuditPicks
          value={narrowing}
          people={people}
          onChange={(patch) => setNarrowing((prev) => ({ ...prev, ...patch }))}
        />
      }
    />
  );
  return (
    <Screen width="wide" tabBar={tabBar} header={header}>
      <AuditBody
        events={events}
        isNarrowed={Object.values(filters).some((filter) => filter !== undefined)}
        people={people}
        onPerson={(person) => setNarrowing({ ...WHOLE_HISTORY, person })}
      />
    </Screen>
  );
}
