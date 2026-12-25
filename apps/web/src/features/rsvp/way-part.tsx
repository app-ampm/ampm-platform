import { useRef } from "react";
import {
  travelDaysOf,
  type RsvpKnownJourney,
  type RsvpWedding,
  type TravelDirection,
} from "@ampm/core";
import { CheckboxField, ClearButton, TextField } from "@ampm/web-forms";
import { textStyles } from "@ampm/ui/styles";

import { LineList } from "./line-list";
import { ModeTiles } from "./mode-tiles";
import { useRsvpCopy, type RsvpCopy } from "./rsvp-copy";
import type { WayDraft } from "./rsvp-draft";
import { RSVP_ROUTES } from "./rsvp-routes";
import { TextLink } from "./text-link";
import type { WayError } from "./travel";
import { wayLines } from "./travel-lines";

const NUMBER_MAX = 20;

const legendOf = (direction: TravelDirection) => `rsvp-${direction}-legend`;

/** What is wrong with a day, in the page's words. */
const errorWords = ({ travel }: RsvpCopy, error: WayError | undefined): string | undefined =>
  error &&
  { missing: travel.dayMissing, far: travel.dayFar, leavesFirst: travel.leavesFirst }[error];

interface WayFieldsProps {
  readonly direction: TravelDirection;
  readonly way: WayDraft & { readonly mode: NonNullable<WayDraft["mode"]> };
  readonly error: WayError | undefined;
  readonly wedding: RsvpWedding;
  readonly onChange: (change: Partial<WayDraft>) => void;
}

/** The ticket: its number, the day and the time. Only the day is needed. */
function TicketFields({ direction, way, error, wedding, onChange }: WayFieldsProps) {
  const copy = useRsvpCopy();
  const { travel } = copy;
  const { first, last } = travelDaysOf(direction, wedding);
  const id = (field: string) => `rsvp-${direction}-${field}`;
  return (
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
      {way.mode === "road" ? null : (
        <TextField
          id={id("number")}
          label={travel.number[way.mode]}
          optionalText={travel.ifKnown}
          maxLength={NUMBER_MAX}
          autoCapitalize="characters"
          value={way.number}
          onChange={({ target }) => onChange({ number: target.value })}
          className="col-span-2 lg:col-span-1"
        />
      )}
      <TextField
        id={id("date")}
        type="date"
        label={travel.day[direction]}
        min={first}
        max={last}
        value={way.date}
        onChange={({ target }) => onChange({ date: target.value })}
        error={errorWords(copy, error)}
        required
      />
      <TextField
        id={id("time")}
        type="time"
        label={travel.time[direction][way.mode]}
        value={way.time}
        onChange={({ target }) => onChange({ time: target.value })}
      />
    </div>
  );
}

function WayFields({ onClear, ...props }: WayFieldsProps & { readonly onClear: () => void }) {
  const { direction, way, onChange } = props;
  const { travel } = useRsvpCopy();
  return (
    <>
      <TicketFields {...props} />
      {way.mode === "road" ? null : (
        <div className="rounded-xl bg-surface-elevated px-4 py-1.5">
          <CheckboxField
            id={`rsvp-${direction}-car`}
            label={travel.car[direction][way.mode]}
            checked={way.needsPickup}
            onChange={({ target }) => onChange({ needsPickup: target.checked })}
          />
        </div>
      )}
      <ClearButton label={travel.clear} legendId={legendOf(direction)} onClear={onClear} />
    </>
  );
}

export interface WayPartProps extends Omit<WayFieldsProps, "way"> {
  readonly way: WayDraft;
  /** What AMPM has of this way already: it is then shown, and changed by the RSVP team alone. */
  readonly known: readonly RsvpKnownJourney[];
}

/**
 * One way of the household's journey (Rsvp-5-Travel): how they go, the ticket and a car to meet them.
 *
 *   <WayPart direction="arrival" known={[]} way={travel.arrival} error={errors.arrival} … />
 */
export function WayPart({ known, way, ...props }: WayPartProps) {
  const copy = useRsvpCopy();
  const { direction, onChange } = props;
  const { travel } = copy;
  const { mode } = way;
  const firstTile = useRef<HTMLInputElement>(null);
  const clear = () => {
    onChange({ mode: null });
    firstTile.current?.focus();
  };
  return (
    <fieldset className="flex min-w-0 flex-col items-stretch gap-3.5">
      <legend id={legendOf(direction)} className="mb-3">
        <h2 className={textStyles({ variant: "heading" })}>{travel.ways[direction]}</h2>
      </legend>
      {known.length > 0 ? (
        <LineList lines={known.flatMap((one) => wayLines(direction, one, copy))}>
          <TextLink before={travel.known} words={travel.change} href={RSVP_ROUTES.ask} />
        </LineList>
      ) : (
        <>
          <ModeTiles
            name={direction}
            value={mode}
            onChange={(next) => onChange({ mode: next })}
            firstTile={firstTile}
          />
          {mode === null ? null : <WayFields {...props} way={{ ...way, mode }} onClear={clear} />}
        </>
      )}
    </fieldset>
  );
}
