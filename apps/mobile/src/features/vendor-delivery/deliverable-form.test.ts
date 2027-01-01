import {
  checkDeliverable,
  deliverableBody,
  deliverableChanges,
  draftFromDeliverable,
  type DeliverableDraft,
} from "./deliverable-form";
import { TEASER } from "./vendor-delivery.test-utils";

const BLANK = draftFromDeliverable({ target: "new", functionId: null });
const faults = (draft: Partial<DeliverableDraft>) =>
  Object.fromEntries(
    Object.entries(checkDeliverable({ ...BLANK, title: "The album", ...draft })).filter(
      ([, fault]) => fault !== undefined,
    ),
  );

describe("something a vendor brings", () => {
  it("needs only its name, and may be due on a day that has gone", () => {
    expect(faults({})).toEqual({});
    expect(faults({ title: "  " })).toEqual({ title: "Say what they bring" });
    expect(faults({ day: "2020-01-01", time: "19:30" })).toEqual({});
  });

  it("has a whole day, and no time without one", () => {
    expect(faults({ day: "12 Feb" })).toEqual({ day: "Enter a whole date, like 12 February 2027" });
    expect(faults({ day: "2027-02-12", time: "7pm" })).toEqual({
      time: "Enter a time, such as 19:30",
    });
    expect(Object.keys(faults({ time: "19:30" }))).toEqual(["day"]);
  });

  it("begins on the function the vendor is for", () => {
    const draft = draftFromDeliverable({ target: "new", functionId: "sangeet" });
    expect(deliverableBody({ ...draft, title: " Stage lights " })).toEqual({
      title: "Stage lights",
      functionId: "sangeet",
      dueDate: null,
      dueTime: null,
      notes: null,
    });
  });

  it("sends only what an edit changed", () => {
    const opened = draftFromDeliverable({ target: TEASER, functionId: null });
    expect(deliverableChanges(opened, opened)).toEqual({});
    expect(deliverableChanges({ ...opened, day: "2026-11-10", notes: "" }, opened)).toEqual({
      dueDate: "2026-11-10",
      notes: null,
    });
  });
});
