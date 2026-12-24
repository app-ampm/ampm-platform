import {
  endsNextDay,
  dayOfWeek,
  type WeddingFunction,
  type WeddingProjectStaffView,
} from "@ampm/core";
import { InternalPanel, Stack, Text } from "@ampm/ui";

import { FactRows, type FactRow } from "@/components/fact-rows";
import { Panel } from "@/components/panel";

import { ChangeLogistics, ChangeLook, type FunctionPartProps } from "./function-parts";
import { clockSpan, outsideWords, roomWords } from "./functions.format";
import type { FunctionRights } from "./use-function-permissions";

export interface FunctionDetailsProps extends Omit<FunctionPartProps, "projectId"> {
  readonly wedding: WeddingProjectStaffView;
  readonly rights: Pick<FunctionRights, "canEditLook" | "canEditLogistics">;
}

const isPastMidnight = ({ startTime, endTime }: WeddingFunction): boolean =>
  startTime !== null && endTime !== null && endsNextDay(startTime, endTime);

/** Where it is, and what the place holds beside the guests expected. */
function venueFact({ venue, guestEstimate }: WeddingFunction): Pick<FactRow, "value" | "detail"> {
  if (!venue) return { value: null };
  const lines = [venue.hotelName, roomWords(venue, guestEstimate)].filter(Boolean);
  return { value: venue.name, detail: lines.length > 0 ? lines.join(". ") : undefined };
}

function factsOf(fn: WeddingFunction, wedding: WeddingProjectStaffView): readonly FactRow[] {
  return [
    { key: "kind", label: "What it is", value: fn.type.name },
    {
      key: "day",
      label: "Day",
      value: dayOfWeek(fn.functionDate),
      detail: outsideWords(fn.functionDate, wedding),
    },
    {
      key: "times",
      label: "Time",
      value: clockSpan(fn) ?? null,
      detail: isPastMidnight(fn) ? "Past midnight" : undefined,
    },
    { key: "venue", label: "Venue", ...venueFact(fn) },
    {
      key: "guests",
      label: "Guests",
      value: fn.guestEstimate === null ? null : fn.guestEstimate.toLocaleString("en-IN"),
      detail: fn.guestEstimate === null ? undefined : "An estimate",
    },
    { key: "theme", label: "Theme", value: fn.theme },
    { key: "dress-code", label: "Dress code", value: fn.dressCode },
  ];
}

interface TeamNoteProps {
  readonly title: string;
  readonly text: string | null;
}

function TeamNote({ title, text }: TeamNoteProps) {
  return (
    <Stack gap={1}>
      <Text variant="label">{title}</Text>
      <Text tone={text ? undefined : "muted"}>{text ?? "Nothing written yet."}</Text>
    </Stack>
  );
}

/**
 * What is known of a function (TW-35): its facts, then what only the team reads. Creative changes its look
 * here and Hospitality its logistics; everyone else who may edit does so from the page's heading.
 *
 *   <FunctionDetails wedding={wedding} fn={fn} rights={rights} />
 */
export function FunctionDetails({ wedding, fn, rights }: FunctionDetailsProps) {
  return (
    <>
      <Panel title="The details" testID="function-details">
        <FactRows items={factsOf(fn, wedding)} />
        {rights.canEditLook ? <ChangeLook projectId={wedding.id} fn={fn} /> : null}
      </Panel>
      <InternalPanel testID="function-team-notes">
        <TeamNote title="Logistics" text={fn.logisticsNotes} />
        {rights.canEditLogistics ? <ChangeLogistics projectId={wedding.id} fn={fn} /> : null}
        <TeamNote title="Notes" text={fn.internalNotes} />
      </InternalPanel>
    </>
  );
}
