import type { ReactNode } from "react";

import { useIncidents } from "@ampm/api-client";
import { incidentsInOrder, type DayContact, type WeddingIncidents } from "@ampm/core";
import { Row, Section, Skeleton, Text } from "@ampm/ui";

import { RingButton } from "@/components/ring-button";
import { RowList } from "@/components/row-list";
import { PartError } from "@/features/day-phone/part-error";
import { IncidentRow } from "@/features/incidents/incident-row";
import { shortName } from "@/features/incidents/incidents.format";
import { useIncidentPermissions } from "@/features/incidents/use-incident-permissions";
import { useThumbSize } from "@/features/wedding-day/use-thumb-size";
import { weddingIncidentsHref } from "@/features/weddings/weddings.format";
import { usePageLink } from "@/navigation/use-page-link";

import type { ConsolePartProps } from "./arriving-panel";
import { MoreLink } from "./more-link";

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

interface CallLeadProps extends Pick<ConsolePartProps, "wedding"> {
  readonly known: WeddingIncidents;
}

/** The lead's number. Of a closed wedding there is nothing left to call about. */
function CallLead({ wedding, known }: CallLeadProps) {
  const { isMe } = useIncidentPermissions(wedding);
  const size = useThumbSize();
  const isOver = wedding.status === "closed";
  const lead = isOver ? undefined : whomToCall(known, wedding.projectLead.id, isMe);
  if (!lead) return null;
  return (
    <Row>
      <RingButton
        name={shortName(lead.name)}
        phone={lead.phone}
        size={size}
        isNamed
        testID="console-call-lead"
      />
    </Row>
  );
}

export interface IncidentsPanelProps extends ConsolePartProps {
  /** The press that reports one, where the page's top has none. */
  readonly report: ReactNode;
}

/**
 * What is still to fix, the worst first and with how long it is open (ALive, TW-76, AC-14.1), and the wedding's lead to
 * call.
 *
 *   <IncidentsPanel wedding={wedding} now={now} refetchInterval={undefined} report={null} />
 */
export function IncidentsPanel({ wedding, now, report }: IncidentsPanelProps) {
  const link = usePageLink();
  const { data, error, refetch } = useIncidents(wedding.id);
  if (!data) {
    if (!error) return <Skeleton className="h-40 w-full rounded-md" />;
    return <PartError title={TITLE} error={error} onRetry={() => void refetch()} />;
  }
  const { open } = incidentsInOrder(data.incidents);
  const href = weddingIncidentsHref(wedding.id);
  return (
    <Section
      title={open.length > 0 ? `${TITLE}, ${open.length} open` : TITLE}
      trailing={<MoreLink label="All of them" href={href} testID="console-all-incidents" />}
      testID="console-incidents"
    >
      {open.length === 0 ? (
        <Text>Nothing is open.</Text>
      ) : (
        <RowList>
          {open.map((incident) => (
            <IncidentRow
              key={incident.id}
              {...{ incident, now }}
              functions={data.functions}
              press={link(href)}
            />
          ))}
        </RowList>
      )}
      {report}
      <CallLead wedding={wedding} known={data} />
    </Section>
  );
}
