import { isAttended, noteTouch } from "./attended";

/* D-415: an app that is only left open doesn't keep its owner signed in. */

it("is in use for a quarter of an hour after a touch", () => {
  const now = jest.spyOn(Date, "now");
  const start = new Date("2027-02-13T08:00:00.000Z").getTime();
  now.mockReturnValue(start);
  noteTouch();
  expect(isAttended()).toBe(true);
  now.mockReturnValue(start + 14 * 60_000);
  expect(isAttended()).toBe(true);
  now.mockReturnValue(start + 15 * 60_000);
  expect(isAttended()).toBe(false);
  noteTouch();
  expect(isAttended()).toBe(true);
  now.mockRestore();
});
