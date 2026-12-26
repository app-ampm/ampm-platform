import { normaliseHotelPhone, type Car, type CarInput } from "@ampm/core";

import { textOrNull, withoutNul, numberRuleError } from "@/features/hotels-admin/hotel-form-fields";

/* What the form for one of the wedding's cars holds and sends (TW-56, D-389). No fetching. */

export interface CarDraft {
  readonly name: string;
  readonly seats: string;
  readonly registration: string;
  readonly driverName: string;
  readonly driverPhone: string;
}

export type CarField = "name" | "seats" | "driverPhone";
export const CAR_FIELD_ORDER = [
  "name",
  "seats",
  "driverPhone",
] as const satisfies readonly CarField[];
export const CAR_LABELS: Readonly<Record<CarField, string>> = {
  name: "What you call it",
  seats: "Seats for guests",
  driverPhone: "Driver’s number",
};
export type CarErrors = Readonly<Partial<Record<CarField, string | undefined>>>;

/** The car to change, or a new one; the cars there are give a new one its name. */
export interface CarSource {
  readonly car: Car | null;
  readonly cars: readonly Pick<Car, "name">[];
}

/** The next name of its kind: "Van 3" after "Van 2"; "Van 1" for the first. */
export function nextName(cars: readonly Pick<Car, "name">[]): string {
  const taken = new Set(cars.map(({ name }) => name.toLowerCase()));
  const numbers = Array.from({ length: cars.length + 1 }, (_, at) => at + 1);
  const free = numbers.find((number) => !taken.has(`van ${number}`)) ?? cars.length + 1;
  return `Van ${free}`;
}

export function draftFromCar({ car, cars }: CarSource): CarDraft {
  if (!car) {
    return { name: nextName(cars), seats: "", registration: "", driverName: "", driverPhone: "" };
  }
  return {
    name: car.name,
    seats: String(car.seats),
    registration: car.registration ?? "",
    driverName: car.driverName ?? "",
    driverPhone: car.driverPhone ?? "",
  };
}

const SEATS_RULE = {
  ...{ min: 1, max: 60, places: 0 },
  message: "A whole number from 1 to 60",
} as const;

export const checkCar = ({
  name,
  seats,
  driverPhone,
}: CarDraft): Record<CarField, string | undefined> => ({
  name: name.trim() === "" ? "Give it a name" : undefined,
  seats: seats.trim() === "" ? "Say how many guests it takes" : numberRuleError(seats, SEATS_RULE),
  driverPhone:
    driverPhone.trim() === "" || normaliseHotelPhone(driverPhone) !== null
      ? undefined
      : "Enter the whole number, such as 98765 43210",
});

const text = (value: string): string | null => textOrNull(withoutNul(value));

export const carBody = (draft: CarDraft): CarInput => ({
  name: withoutNul(draft.name).trim(),
  seats: Number(draft.seats),
  registration: text(draft.registration),
  driverName: text(draft.driverName),
  driverPhone: text(draft.driverPhone),
});
