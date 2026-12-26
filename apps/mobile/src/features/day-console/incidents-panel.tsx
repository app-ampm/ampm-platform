import { useIncidents } from "@ampm/api-client";
import { incidentsInOrder, type DayContact, type WeddingIncidents } from "@ampm/core";
import { Row, Skeleton, Text } from "@ampm/ui";

import { Panel } from "@/components/panel";
import { PanelMore } from "@/components/panel-more";
import { RingButton } from "@/components/ring-button";
import { RowList } from "@/components/row-list";
import { PartError } from "@/features/day-phone/part-error";
import { IncidentRow } from "@/features/incidents/incident-row";
import { shortName } from "@/features/incidents/incidents.format";
import { ReportButton } from "@/features/incidents/report-button";
import { useIncidentPermissions } from "@/features/incidents/use-incident-permissions";
import { weddingIncidentsHref } from "@/features/weddings/weddings.format";
import { usePageLink } from "@/navigation/use-page-link";

import type { ConsolePartProps } from "./arriving-panel";

const TITLE = "Incidents";

/** The wedding's lead, or a Super Admin where the lead gave no number or is the reader: anybody on duty may need them. */
function whomToCall(
  { people, seniors }: WeddingIncidents,
  leadId: string,
  isMe: (id: string) => boolean,
): DayContact | undefined {
  const canCall = ({ id, phone }: DayContact): boolean => phone !== null && !isMe(id);
  const all = [...people, ...seniors].filter(canCall);
  return all.find(({ id }) => id === leadId) ?? seniors.find(canCall);
}

interface FootProps extends Pick<ConsolePartProps, "wedding"> {
  readonly known: WeddingIncidents;
}

/** Reporting one, and the lead's number. Of a closed wedding there is nothing left to call about. */
function Foot({ wedding, known }: FootProps) {
  const { isMe } = useIncidentPermissions(wedding);
  const isOver = wedding.status === "closed";
  const lead = isOver ? undefined : whomToCall(known, wedding.projectLead.id, isMe);
  return (
    <Row gap={2.5} wrap>
      <ReportButton wedding={wedding} />
      {lead ? (
        <RingButton
          name={shortName(lead.name)}
          phone={lead.phone}
          size="md"
          isNamed
          testID="console-call-lead"
        />
      ) : null}
    </Row>
  );
}

/**
 * What is still to fix, the worst first and with how long it is open (TW-76, AC-14.1), the way to report one, and the
 * wedding's lead to call.
 *
 *   <IncidentsPanel wedding={wedding} now={now} refetchInterval={undefined} />
 */
export function IncidentsPanel({ wedding, now }: ConsolePartProps) {
  const link = usePageLink();
  const { data, error, refetch } = useIncidents(wedding.id);
  if (!data) {
    if (!error) return <Skeleton className="h-40 w-full rounded-3xl" />;
    return <PartError title={TITLE} error={error} onRetry={() => void refetch()} />;
  }
  const { open } = incidentsInOrder(data.incidents);
  const href = weddingIncidentsHref(wedding.id);
  return (
    <Panel
      title={open.length > 0 ? `${TITLE}: ${open.length} open` : TITLE}
      trailing={<PanelMore label="All incidents" href={href} testID="console-all-incidents" />}
      testID="console-incidents"
    >
      {open.length === 0 ? <Text tone="muted">Nothing is open.</Text> : null}
      <RowList>
        {open.map((incident, index) => (
          <IncidentRow
            key={incident.id}
            {...{ incident, now }}
            functions={data.functions}
            press={link(href)}
            isFirst={index === 0}
          />
        ))}
      </RowList>
      <Foot wedding={wedding} known={data} />
    </Panel>
  );
}
