import { newHotelRequestFixture, requestSummaryFixture } from "./info-requests.test-utils";
import {
  firstToDo,
  requestFigures,
  requestMark,
  requestPlace,
  requestToReadText,
  requestUnderName,
} from "./requests-list.format";

const NOW = new Date("2026-12-21T10:00:00.000Z");
const OPEN = requestSummaryFixture({ sectionsDone: 4, lastActivityAt: "2026-12-10T10:00:00.000Z" });
const ENDED = { ...OPEN, isExpired: true };
const TO_READ = { ...OPEN, status: "submitted", sectionsDone: 7 } as const;
const BEING_READ = { ...TO_READ, status: "in_review" } as const;

describe("a row of the hotel forms", () => {
  it("says where the hotel is, which form it is and how much is done", () => {
    expect(requestPlace(newHotelRequestFixture())).toBe("Jaisalmer, a new hotel");
    expect(requestUnderName(OPEN)).toBe("Udaipur, first form. 4 of 7 sections");
    expect(
      requestUnderName({ ...OPEN, kind: "refresh", isTest: true, destinationName: null }),
    ).toBe("An update, a test. 4 of 7 sections");
  });

  it("ends in where the form stands and since when", () => {
    expect(requestMark(OPEN, NOW)).toEqual({
      label: "Filling it in",
      tone: "info",
      under: "Changed 10 December",
    });
    expect(requestMark(ENDED, NOW)).toEqual({
      label: "Link ended",
      tone: "danger",
      under: "24 December",
    });
  });

  it("still says a form is to be read once its link has ended", () => {
    expect(requestMark({ ...TO_READ, isExpired: true }, NOW)).toEqual({
      label: "To read",
      tone: "danger",
      under: "Link ended 24 December",
    });
  });
});

describe("the form to start with", () => {
  it("is one to read, then one being read, then one whose link has ended", () => {
    expect(firstToDo([OPEN, ENDED, BEING_READ, TO_READ])).toBe(TO_READ);
    expect(firstToDo([OPEN, ENDED, BEING_READ])).toBe(BEING_READ);
    expect(firstToDo([OPEN, ENDED])).toBe(ENDED);
    expect(firstToDo([OPEN, { ...ENDED, status: "revoked" }])).toBeUndefined();
  });

  it("says what is asked, and that somebody is on it already", () => {
    expect(requestToReadText(TO_READ)).toBe(
      "They sent their form back. 7 of 7 sections are done. Read it, then choose what to keep.",
    );
    expect(requestToReadText(BEING_READ)).toBe(
      "Somebody has started to read it. 7 of 7 sections are done.",
    );
  });
});

it("counts the forms by where they stand, a link that ended apart", () => {
  const figures = requestFigures([OPEN, ENDED, TO_READ, BEING_READ]);
  expect(figures.map(({ value, note }) => `${value} ${note}`)).toEqual([
    "1 To read",
    "1 With the hotel",
    "1 Link ended",
  ]);
});
