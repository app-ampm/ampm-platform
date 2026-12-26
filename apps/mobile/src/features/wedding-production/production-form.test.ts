import { NO_VENDOR, vendorOptions } from "@/features/wedding-day/vendor-choice";

import { sangeet } from "../wedding-readiness/readiness.test-utils";
import { actBody, actChanges, actErrors, draftFromAct, feeFault } from "./act-form";
import { DHOL, DJ, GENERATOR, GOLD_SOUND, MICS, SOUND_CHECK } from "./production.test-utils";
import {
  checkOptions,
  draftFromThing,
  personOptions,
  thingBody,
  thingChanges,
  thingErrors,
} from "./thing-form";

const { function: fn } = sangeet(null);
const opened = draftFromAct({ function: fn, act: DJ });
const fresh = draftFromAct({ function: fn, act: "new" });

describe("an act's form (D-405)", () => {
  it("opens on India's clock, a new one on its function's day", () => {
    expect(opened).toMatchObject({ day: "2027-02-13", from: "21:00", until: "00:30" });
    expect(fresh).toMatchObject({ day: "2027-02-13", from: "", vendor: NO_VENDOR });
    expect(draftFromAct(null)).toMatchObject({ performance: "", day: "" });
  });

  it("sends only what was changed, and a set past midnight ends the day after", () => {
    expect(actChanges(opened, opened)).toEqual({});
    expect(actChanges({ ...opened, until: "01:15" }, opened)).toEqual({
      endsAt: "2027-02-13T19:45:00.000Z",
    });
    expect(actChanges({ ...opened, from: "", until: "" }, opened)).toEqual({
      startsAt: null,
      endsAt: null,
    });
    expect(actBody({ ...fresh, performance: " Dhol ", from: "19:00" })).toEqual({
      performance: "Dhol",
      artistName: null,
      vendorOptionId: null,
      startsAt: "2027-02-13T13:30:00.000Z",
      endsAt: null,
      hospitality: null,
      travel: null,
    });
  });

  it("asks for what is performed, and for a start where there is an end", () => {
    expect(actErrors(fresh).performance).toBe("Say what is performed");
    const act = { ...fresh, performance: "Dhol" };
    expect(Object.values(actErrors(act)).filter(Boolean)).toEqual([]);
    expect(actErrors({ ...act, until: "22:00" }).from).toBe("Say when it starts too");
    expect(actErrors({ ...act, from: "9 pm" }).from).toBe("Enter a time, such as 22:30");
    expect(actErrors({ ...act, from: "21:00", day: "" }).day).toBe("Choose the day");
  });

  it("keeps a vendor that is off the wedding among the choices", () => {
    expect(vendorOptions([GOLD_SOUND], DJ.vendor)).toHaveLength(2);
    expect(vendorOptions([], DJ.vendor).map(({ label }) => label)).toEqual([
      "No vendor",
      "Gold Sound",
    ]);
    expect(vendorOptions([], DHOL.vendor)).toHaveLength(1);
  });

  it("takes any fee an act can have, and none", () => {
    expect(feeFault("")).toBeUndefined();
    expect(feeFault("85000")).toBeUndefined();
    expect(feeFault("a lot")).toBe("Enter the fee in rupees, such as 25000");
    expect(feeFault("99999999999")).toBeDefined();
  });
});

describe("the form of a thing a stage needs (D-405)", () => {
  const thing = draftFromThing(MICS);

  it("opens on what stands there and sends only what was changed", () => {
    expect(thing).toMatchObject({ quantity: "4", day: "2027-02-13", time: "16:00" });
    expect(thingChanges(thing, thing)).toEqual({});
    expect(thingChanges({ ...thing, quantity: "6", check: "none" }, thing)).toEqual({
      quantity: 6,
      checkId: null,
    });
  });

  it("means midday by a day without a time", () => {
    const body = thingBody({ ...draftFromThing(GENERATOR), day: "2027-02-13" });
    expect(body).toMatchObject({ readyBy: "2027-02-13T06:30:00.000Z", ownerId: null });
  });

  it("asks for what it is, how many, and a day where there is a time", () => {
    const blank = draftFromThing(null);
    expect(thingErrors(blank)).toMatchObject({
      description: "Say what it is",
      quantity: undefined,
    });
    expect(thingErrors({ ...blank, quantity: "0" }).quantity).toBe("Enter how many, such as 4");
    expect(thingErrors({ ...blank, quantity: "1.5" }).quantity).toBe("Enter how many, such as 4");
    expect(thingErrors({ ...blank, quantity: "10000" }).quantity).toBe("9999 at most");
    expect(thingErrors({ ...blank, time: "16:00" }).day).toBe("Choose the day");
    expect(thingErrors({ ...blank, day: "2027-02-13", time: "4" }).time).toBeDefined();
  });

  it("offers the function's checks, and whoever has it now though they left", () => {
    expect(checkOptions([SOUND_CHECK]).map(({ label }) => label)).toEqual([
      "No check",
      "Sound check",
    ]);
    expect(personOptions([], MICS.owner).map(({ label }) => label)).toEqual([
      "Nobody yet",
      "Priya Manager",
    ]);
  });
});
