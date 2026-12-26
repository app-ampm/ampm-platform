import { useIncidents, useRoster } from "@ampm/api-client";
import { ON_SITE_ROLE_WORDS, type WeddingRoster } from "@ampm/core";
import { Skeleton, Text } from "@ampm/ui";

import { Panel } from "@/components/panel";
import { PanelMore } from "@/components/panel-more";
import { PhoneRow } from "@/components/phone-row";
import { RingButton } from "@/components/ring-button";
import { RowList } from "@/components/row-list";
import { PartError } from "@/features/day-phone/part-error";
import { DutyButtons } from "@/features/roster/duty-buttons";
import { dutyCount, dutyLines, type DutyLine } from "@/features/roster/duty.format";
import { weddingRosterHref } from "@/features/weddings/weddings.format";

import type { ConsolePartProps } from "./arriving-panel";

const TITLE = "On duty";

interface LineProps {
  readonly line: DutyLine;
  readonly roster: WeddingRoster;
  /** To call somebody who is missing. */
  readonly phone: string | null;
  readonly projectId: string;
  readonly now: Date;
  readonly isFirst: boolean;
}

function DutyRow({ line, roster, phone, projectId, now, isFirst }: LineProps) {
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
          {isMissing ? (
            <RingButton
              name={shift.person.name}
              phone={phone}
              isSign
              testID={`on-duty-call-${shift.id}`}
            />
          ) : null}
          <DutyButtons {...{ projectId, shift, now }} isMine={false} />
        </>
      }
      label={[shift.person.name, detail, standing].join(", ")}
      isFirst={isFirst}
      testID={`on-duty-${shift.id}`}
    />
  );
}

/**
 * Who of the team is there, who is missing and who comes within the hour (TW-76, D-421), for whoever writes the roster.
 *
 *   <DutyPanel wedding={wedding} now={now} refetchInterval={20_000} />
 */
export function DutyPanel({ wedding: { id: projectId }, now, refetchInterval }: ConsolePartProps) {
  const { data: roster, error, refetch } = useRoster(projectId, { refetchInterval });
  // The numbers come with the incidents, which are on the console anyway.
  const people = useIncidents(projectId).data?.people;
  if (!roster) {
    if (!error) return <Skeleton className="h-40 w-full rounded-3xl" />;
    return <PartError title={TITLE} error={error} onRetry={() => void refetch()} />;
  }
  const phoneOf = (id: string) => people?.find((each) => each.id === id)?.phone ?? null;
  const lines = dutyLines(roster.shifts, now);
  const count = dutyCount(lines);
  return (
    <Panel
      title={count ? `${TITLE}: ${count}` : TITLE}
      trailing={
        <PanelMore label="Roster" href={weddingRosterHref(projectId)} testID="console-roster" />
      }
      testID="console-duty"
    >
      {lines.length === 0 ? (
        <Text tone="muted">Nobody of the team is due in the next hour.</Text>
      ) : null}
      <RowList>
        {lines.map((line, index) => (
          <DutyRow
            key={line.shift.id}
            {...{ line, roster, projectId, now }}
            phone={phoneOf(line.shift.person.id)}
            isFirst={index === 0}
          />
        ))}
      </RowList>
    </Panel>
  );
}
