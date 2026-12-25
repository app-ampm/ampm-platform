import { answerKey, answersGiven, answersOf, withComing } from "./reply-form";
import {
  HALDI_ID,
  householdFixture,
  MEERA_ID,
  ROHAN_ID,
  SANGEET_ID,
  withoutReplies,
} from "./guests.test-utils";

/* What a household says, as the sheet holds it (D-359): Rohan is asked to two functions, Meera to one, Ved to none. */

const household = householdFixture();
const opened = answersOf(household);

it("opens with every answer as it stands, and sends nothing until one is changed", () => {
  expect(Object.keys(opened)).toHaveLength(3);
  expect(answersGiven(household, opened, opened)).toEqual([]);
  expect(answersOf(withoutReplies(household))).toEqual({});
});

it("sends only what was changed, the one taken back included", () => {
  const haldi = answerKey({ guestId: ROHAN_ID, functionId: HALDI_ID });
  const came = { ...opened, [haldi]: "attending" } as const;
  expect(answersGiven(household, opened, came)).toEqual([
    { guestId: ROHAN_ID, functionId: HALDI_ID, status: "attending" },
  ]);
  expect(answersGiven(household, came, opened)).toEqual([
    { guestId: ROHAN_ID, functionId: HALDI_ID, status: "no_response" },
  ]);
});

it("has everybody come to everything they are asked to, or one of them", () => {
  expect(answersGiven(household, opened, withComing(household, opened))).toEqual([
    { guestId: ROHAN_ID, functionId: HALDI_ID, status: "attending" },
    { guestId: ROHAN_ID, functionId: SANGEET_ID, status: "attending" },
    { guestId: MEERA_ID, functionId: HALDI_ID, status: "attending" },
  ]);
  expect(answersGiven(household, opened, withComing(household, opened, MEERA_ID))).toEqual([
    { guestId: MEERA_ID, functionId: HALDI_ID, status: "attending" },
  ]);
});
