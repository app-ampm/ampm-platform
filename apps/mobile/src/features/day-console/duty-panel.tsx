import { useIncidents, useRoster } from "@ampm/api-client";
import { ON_SITE_ROLE_WORDS, type WeddingRoster } from "@ampm/core";
import { Skeleton, Text } from "@ampm/ui";

import { Panel } from "@/components/panel";
import { PhoneRow } from "@/components/phone-row";
import { RingButton } from "@/components/ring-button";
import { RowList } from "@/components/row-list";
import { PartError } from "@/features/day-phone/part-error";
import { DutyButtons } from "@/features/roster/duty-buttons";
import { dutyCount, dutyLines, type DutyLine } from "@/features/roster/duty.format";
import { useIncidentPermissions } from "@/features/incidents/use-incident-permissions";
import { useThumbSize } from "@/features/wedding-day/use-thumb-size";
import { weddingRosterHref } from "@/features/weddings/weddings.format";

import type { ConsolePartProps } from "./arriving-panel";
import { MoreLink } from "./more-link";

const TITLE = "On duty";

interface LineProps {
  readonly line: DutyLine;
  readonly roster: WeddingRoster;
  /** To call them; null for the reader, and for whoever gave no number. */
  readonly phone: string | null;
  readonly projectId: string;
  readonly now: Date;
}

function DutyRow({ line, roster, phone, projectId, now }: LineProps) {
  const size = useThumbSize("sm");
  const { shift, standing, isMissing } = line;
  const fn = roster.functions.find(({ id }) => id === shift.functionId);
  const detail = [ON_SITE_ROLE_WORDS[shift.role], fn?.name].filter(Boolean).join(", ");
  return (
    <PhoneRow
      title={shift.person.name}
      detail={detail}
      standing={standing}
      isAlert={isMissing}
      hasButtons
      trailing={
        <>
          <RingButton
            name={shift.person.name}
            phone={phone}
            isSign
            size={size}
            testID={`on-duty-call-${shift.id}`}
          />
          <DutyButtons {...{ projectId, shift, now }} isMine={false} />
        </>
      }
      label={[shift.person.name, detail, standing].join(", ")}
      testID={`on-duty-${shift.id}`}
    />
  );
}

/**
 * Who of the team is there, who is missing and who comes within the hour (ALive, TW-76, D-421), for whoever writes the
 * roster, each to be called.
 *
 *   <DutyPanel wedding={wedding} now={now} refetchInterval={20_000} />
 */
export function DutyPanel({ wedding, now, refetchInterval }: ConsolePartProps) {
  const { id: projectId } = wedding;
  const { isMe } = useIncidentPermissions(wedding);
  const { data: roster, error, refetch } = useRoster(projectId, { refetchInterval });
  // The numbers come with the incidents, which are on the console anyway.
  const people = useIncidents(projectId).data?.people;
  if (!roster) {
    if (!error) return <Skeleton className="h-40 w-full rounded-md" />;
    return <PartError title={TITLE} error={error} onRetry={() => void refetch()} />;
  }
  const phoneOf = (id: string): string | null =>
    isMe(id) ? null : (people?.find((each) => each.id === id)?.phone ?? null);
  const lines = dutyLines(roster.shifts, now);
  const count = dutyCount(lines);
  return (
    <Panel
      title={TITLE}
      trailing={
        <MoreLink label="Roster" href={weddingRosterHref(projectId)} testID="console-roster" />
      }
      testID="console-duty"
    >
      <Text className="text-sm">{count ?? "Nobody of the team is due in the next hour."}</Text>
      {lines.length > 0 ? (
        <RowList>
          {lines.map((line) => (
            <DutyRow
              key={line.shift.id}
              {...{ line, roster, projectId, now }}
              phone={phoneOf(line.shift.person.id)}
            />
          ))}
        </RowList>
      ) : null}
    </Panel>
  );
}
