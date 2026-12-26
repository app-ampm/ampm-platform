import { backAt, dayInFull, indiaDate, type Car, type Ride } from "@ampm/core";

import { PdfSheet } from "../../../pdf/pdf-sheet.js";
import type { PdfRow } from "../../../pdf/pdf-table.js";

const KIND = "Cars";

/** Some of those in a car who are on one flight, train or drive, as the driver looks for them. */
export interface SheetParty {
  /** "6E 2131 from Mumbai, 13:05"; "No flight or train known" for people who are on none. */
  readonly journey: string;
  readonly names: readonly string[];
}

/** One time a car goes out, with those who still come. */
export interface SheetRide extends Pick<Ride, "direction" | "date" | "time" | "minutes" | "notes"> {
  readonly parties: readonly SheetParty[];
}

export interface SheetCar extends Pick<Car, "name" | "seats" | "registration" | "driverName"> {
  readonly rides: readonly SheetRide[];
}

/** What the drivers of a wedding are given for one day. */
export interface DriversSheet {
  readonly wedding: string;
  readonly date: string;
  readonly cars: readonly SheetCar[];
  /** Whom a driver rings when somebody is not there: the wedding's RSVP team. */
  readonly phone: string | null;
}

const peopleWords = (count: number): string => (count === 1 ? "1 person" : `${count} people`);

const countOf = ({ parties }: SheetRide): number =>
  parties.reduce((sum, { names }) => sum + names.length, 0);

/** A ride as the driver reads it: when to be there, whom to meet or take, and when the car is back. */
export function rowOf(ride: SheetRide): PdfRow {
  const { date, time } = backAt(ride);
  const back = date === ride.date ? time : `${time} the next day`;
  const way = ride.direction === "arrival" ? "Meet" : "Take";
  const parties = ride.parties.map(({ journey, names }) => `${journey}: ${names.join(", ")}`);
  return {
    cells: [ride.time, `${way} ${peopleWords(countOf(ride))}`, `Back by ${back}`],
    detail: [...parties, ...(ride.notes === null ? [] : [ride.notes])].join("\n"),
  };
}

function carPart(
  sheet: PdfSheet,
  { name, driverName, registration, seats, rides }: SheetCar,
): void {
  sheet.heading(driverName === null ? name : `${name}, ${driverName}`);
  const about = [registration, seats === 1 ? "1 seat" : `${seats} seats`];
  sheet.note(about.filter(Boolean).join(", "));
  sheet.y += 4;
  sheet.table({
    columns: [
      { header: "Be there", share: 2 },
      { header: "Whom", share: 7 },
      { header: "Back", share: 3 },
    ],
    rows: rides.map(rowOf),
    detailUnder: 1,
  });
}

/**
 * A day of the cars on paper, for the drivers (TW-56, D-389): each car with its rides in the order of the clock, and
 * whom it meets on which flight. Names and nothing else of a guest: no number, no need, no address.
 *
 * @example
 * const bytes = await renderDriversSheet({ wedding, date: "2027-02-12", cars, phone }, new Date());
 */
export function renderDriversSheet(of: DriversSheet, now: Date): Promise<Buffer> {
  const day = dayInFull(of.date);
  const foot = `${of.wedding}, ${day}. Flights may still change.`;
  const sheet = new PdfSheet({ title: `${KIND}, ${day}`, madeOn: indiaDate(now), foot });
  sheet.masthead(KIND);
  sheet.title(day);
  sheet.note(of.wedding);
  if (of.phone !== null) sheet.paragraph(`Somebody isn’t there? Ring AMPM on ${of.phone}.`);
  for (const car of of.cars) carPart(sheet, car);
  return sheet.finish();
}
