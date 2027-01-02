import {
  travelDaysOf,
  travelMode,
  type RsvpKnownJourney,
  type RsvpWedding,
  type TravelDirection,
} from "@ampm/core";
import { CheckboxField, TextField } from "@ampm/web-forms";

import { HeadedChoice, HeadedGroup } from "./headed-choice";
import { LineList } from "./line-list";
import { useRsvpCopy, type RsvpCopy } from "./rsvp-copy";
import type { WayDraft } from "./rsvp-draft";
import { RSVP_ROUTES } from "./rsvp-routes";
import { TextLink } from "./text-link";
import type { WayError } from "./travel";
import { wayLine } from "./travel-lines";

const NUMBER_MAX = 20;
/** Beside each other, and one under the other on a phone too narrow to show a whole day in half of it. */
const HALF = "min-w-36 flex-1";

/** What is wrong with a day, in the page's words. */
const errorWords = (travel: RsvpCopy["travel"], error: WayError | undefined): string | undefined =>
  error &&
  { missing: travel.dayMissing, far: travel.dayFar, leavesFirst: travel.leavesFirst }[error];

/** The id of one of a way's fields: the page's error moves the focus to it by this. */
const fieldId = (direction: TravelDirection, field: "date" | "time" | "number" | "car"): string =>
  `rsvp-${direction}-${field}`;

interface WayFieldsProps {
  readonly direction: TravelDirection;
  readonly way: WayDraft & { readonly mode: NonNullable<WayDraft["mode"]> };
  readonly error: WayError | undefined;
  readonly wedding: RsvpWedding;
  readonly onChange: (change: Partial<WayDraft>) => void;
}

/** The flight's or the train's number, where there is one. */
function TicketNumber({ direction, way, onChange }: WayFieldsProps) {
  const { travel } = useRsvpCopy();
  if (way.mode === "road") return null;
  return (
    <TextField
      id={fieldId(direction, "number")}
      label={travel.number[way.mode]}
      optionalText={travel.ifKnown}
      maxLength={NUMBER_MAX}
      autoCapitalize="characters"
      value={way.number}
      onChange={({ target }) => onChange({ number: target.value })}
      className="w-full"
    />
  );
}

/** The ticket: the day, the time and its number. Only the day is needed. */
function TicketFields(props: WayFieldsProps) {
  const { direction, way, error, wedding, onChange } = props;
  const { travel } = useRsvpCopy();
  const { first, last } = travelDaysOf(direction, wedding);
  return (
    <div className="flex flex-wrap items-start gap-3 md:gap-3.5">
      <TextField
        id={fieldId(direction, "date")}
        type="date"
        hint={travel.chooseDay}
        label={travel.day[direction]}
        min={first}
        max={last}
        value={way.date}
        onChange={({ target }) => onChange({ date: target.value })}
        error={errorWords(travel, error)}
        className={HALF}
        required
      />
      <TextField
        id={fieldId(direction, "time")}
        type="time"
        hint={travel.chooseTime}
        label={travel.time[direction][way.mode]}
        value={way.time}
        onChange={({ target }) => onChange({ time: target.value })}
        className={HALF}
      />
      <TicketNumber {...props} />
    </div>
  );
}

function WayFields(props: WayFieldsProps) {
  const { direction, way, onChange } = props;
  const { travel } = useRsvpCopy();
  return (
    <>
      <TicketFields {...props} />
      {way.mode === "road" ? null : (
        <div className="flex min-h-15 flex-col justify-center border-y border-subtle">
          <CheckboxField
            id={fieldId(direction, "car")}
            label={travel.car[direction][way.mode]}
            checked={way.needsPickup}
            onChange={({ target }) => onChange({ needsPickup: target.checked })}
          />
        </div>
      )}
    </>
  );
}

export interface WayPartProps extends Omit<WayFieldsProps, "way"> {
  readonly way: WayDraft;
  /** What AMPM has of this way already: it is then shown, and changed by the RSVP team alone. */
  readonly known: readonly RsvpKnownJourney[];
}

/**
 * One way of the household's journey (ARsvpTravel): how they go, the ticket and a car to meet them.
 *
 *   <WayPart direction="arrival" known={[]} way={travel.arrival} error={errors.arrival} … />
 */
export function WayPart({ known, way, ...props }: WayPartProps) {
  const copy = useRsvpCopy();
  const { direction, onChange } = props;
  const { travel } = copy;
  const { mode } = way;
  const question = { name: direction, title: travel.ways[direction] };
  if (known.length > 0)
    return (
      <HeadedGroup {...question}>
        <LineList lines={known.map((one) => wayLine(direction, one, copy))}>
          <TextLink before={travel.known} words={travel.change} href={RSVP_ROUTES.ask} />
        </LineList>
      </HeadedGroup>
    );
  return (
    <HeadedChoice
      {...question}
      options={travelMode.options.map((value) => ({ value, label: travel.modes[value] }))}
      value={mode}
      onChange={(next) => onChange({ mode: next })}
      clearLabel={travel.clear}
    >
      {mode === null ? null : <WayFields {...props} way={{ ...way, mode }} />}
    </HeadedChoice>
  );
}
