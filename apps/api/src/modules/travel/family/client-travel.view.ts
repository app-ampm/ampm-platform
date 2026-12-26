import {
  expectedAt,
  stillTravelling,
  type ClientHouseholdDetail,
  type ClientHouseholdTravel,
  type ClientTravelDay,
  type ClientTravelNumbers,
  type Journey,
} from "@ampm/core";

const peopleOn = (journeys: readonly Journey[]): number => journeys.flatMap(stillTravelling).length;
const goes =
  (wanted: Journey["direction"]) =>
  ({ direction }: Journey): boolean =>
    direction === wanted;
const isHere = ({ arrivedAt }: Journey): boolean => arrivedAt !== null;

function daysOf(journeys: readonly Journey[]): ClientTravelDay[] {
  const days = [...new Set(journeys.map((journey) => expectedAt(journey).date))].sort();
  return days
    .map((date) => {
      const theirs = journeys.filter((journey) => expectedAt(journey).date === date);
      return {
        date,
        arriving: peopleOn(theirs.filter(goes("arrival"))),
        leaving: peopleOn(theirs.filter(goes("departure"))),
      };
    })
    .filter(({ arriving, leaving }) => arriving + leaving > 0);
}

/** How a wedding's guests travel, in numbers, for its family. Somebody who no longer comes is in none of them. */
export function toClientTravelNumbers(
  journeys: readonly Journey[],
  untold: number,
): ClientTravelNumbers {
  const arrivals = journeys.filter(goes("arrival"));
  return {
    told: peopleOn(arrivals),
    untold,
    here: peopleOn(arrivals.filter(isHere)),
    days: daysOf(journeys),
  };
}

/** How one household travels, by what each of it said and the journeys its people are on. */
export function toClientHouseholdTravel(
  { guests }: Pick<ClientHouseholdDetail, "guests">,
  journeys: readonly Journey[],
): ClientHouseholdTravel {
  const own = new Set(guests.map(({ id }) => id));
  const theirs = journeys
    .map((journey) => ({
      ...journey,
      people: stillTravelling(journey).filter(({ guestId }) => own.has(guestId)),
    }))
    .filter(({ people }) => people.length > 0);
  const coming = guests.filter(({ answers }) => answers.some(({ reply }) => reply === "coming"));
  const arrivals = theirs.filter(goes("arrival"));
  const areOn = (those: readonly Journey[]): boolean =>
    coming.every(({ id }) =>
      those.some(({ people }) => people.some(({ guestId }) => guestId === id)),
    );
  return {
    standing:
      coming.length === 0
        ? "nobody"
        : areOn(arrivals.filter(isHere))
          ? "here"
          : areOn(arrivals)
            ? "told"
            : "waiting",
    journeys: theirs.map((journey) => ({
      ...{ id: journey.id, direction: journey.direction, mode: journey.mode },
      city: journey.direction === "arrival" ? journey.from : journey.to,
      ...expectedAt(journey),
      isHere: isHere(journey),
      people: journey.people.map(({ name }) => name),
    })),
  };
}
