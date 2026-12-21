import { useMemo, useState, type ReactNode } from "react";
import { View } from "react-native";
import type { UseQueryResult } from "@tanstack/react-query";

import { useAuditEvents } from "@ampm/api-client";
import {
  isoDateTimeFromDate,
  type AuditEventPage,
  type AuditEventView,
  type AuditExportQuery,
} from "@ampm/core";
import {
  Button,
  DateRangeField,
  EmptyState,
  FilterChip,
  QueryErrorState,
  Row,
  Screen,
  Stack,
  Text,
  type DateRange,
} from "@ampm/ui";

import { useGoToSignIn } from "@/navigation/sign-in";

import { AuditEventDetailSheet } from "./audit-event-detail-sheet";
import { AuditEventsTable } from "./audit-events-table";
import { AUDIT_VIEWS, auditViewFilter, type AuditPeople, type AuditView } from "./audit-log.format";
import { RowsLoading } from "./rows-loading";
import { SettingsHeader } from "./settings-header";
import { useAuditCsvExport } from "./use-audit-csv-export";
import { useAuditPeople } from "./use-audit-people";

/** What the list and the download ask for; the last day of the range is in it to its end. */
function auditFilters(range: DateRange, view: AuditView): AuditExportQuery {
  return {
    from: range.from ? isoDateTimeFromDate(range.from) : undefined,
    to: range.to ? `${range.to}T23:59:59.999Z` : undefined,
    ...auditViewFilter(view),
  };
}

interface BodyProps {
  readonly events: UseQueryResult<AuditEventPage>;
  readonly people: AuditPeople;
  readonly onOpen: (event: AuditEventView) => void;
}

function AuditBody({ events, people, onOpen }: BodyProps) {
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

interface ViewChipsProps {
  readonly view: AuditView;
  readonly onView: (view: AuditView) => void;
}

function ViewChips({ view, onView }: ViewChipsProps) {
  return (
    <Row gap={2} wrap className="min-w-0 md:flex-1" testID="audit-action">
      {AUDIT_VIEWS.map((option) => (
        <FilterChip
          key={option.view}
          label={option.label}
          selected={view === option.view}
          onPress={() => onView(option.view)}
          testID={`audit-action-option-${option.view}`}
        />
      ))}
    </Row>
  );
}

export interface AuditLogScreenProps {
  /** The app's tab bar (the route supplies it); the screen keeps room for it at the end. */
  readonly tabBar?: ReactNode;
}

/**
 * The history (Admin-History, TW-96): everything anyone changed, opened or downloaded, newest first,
 * narrowed by what they did and by dates, and downloaded as it is narrowed. Only the Super Admin reads
 * it, and nobody can change it. A row opens the whole record.
 *
 *   <AuditLogScreen tabBar={<AppTabBar />} />
 */
export function AuditLogScreen({ tabBar }: AuditLogScreenProps) {
  const [range, setRange] = useState<DateRange>({});
  const [view, setView] = useState<AuditView>("everything");
  const filters = useMemo(() => auditFilters(range, view), [range, view]);
  const events = useAuditEvents(filters);
  const people = useAuditPeople();
  const csv = useAuditCsvExport(filters);
  const [selected, setSelected] = useState<AuditEventView | null>(null);
  const header = (
    <SettingsHeader
      title="History"
      subtitle="Everything anyone changed, opened or downloaded. Nobody can edit it."
      actions={
        <Button
          variant="secondary"
          icon="download"
          loading={csv.pending}
          onPress={csv.run}
          testID="audit-export"
        >
          Download
        </Button>
      }
    />
  );
  return (
    <Screen width="wide" tabBar={tabBar} header={header}>
      <Stack gap={4.5}>
        <View
          className="gap-3 md:flex-row md:items-end md:justify-between md:gap-4"
          testID="audit-filters"
        >
          <ViewChips view={view} onView={setView} />
          <DateRangeField
            label="Dates"
            value={range}
            onChange={setRange}
            testID="audit-range"
            className="md:w-56 md:shrink-0"
          />
        </View>
        <AuditBody events={events} people={people} onOpen={setSelected} />
      </Stack>
      <AuditEventDetailSheet event={selected} people={people} onClose={() => setSelected(null)} />
    </Screen>
  );
}
