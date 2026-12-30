import { createAppUpdate } from "./app-update";

const FAULT = Object.assign(new Error("GET /me: name invalid_type"), { name: "UnreadableAnswer" });

function setUp(newest: "coming" | "none" | "no_answer") {
  const report = jest.fn();
  const getNewest = jest.fn(() => Promise.resolve(newest));
  const update = createAppUpdate({ report, getNewest });
  const steps: string[] = [];
  update.subscribe(() => steps.push(update.getStep()));
  return { report, getNewest, update, steps };
}

describe("an app that AMPM is ahead of (D-462)", () => {
  it("asks for an update once, and tells of every answer it couldn't read", () => {
    const { report, update, steps } = setUp("coming");
    update.isNeeded(FAULT as never);
    update.isNeeded(null);
    expect(report).toHaveBeenCalledTimes(1);
    expect(report).toHaveBeenCalledWith(FAULT);
    expect(steps).toEqual(["needed"]);
  });

  it("gets the newest one when that is asked for, once however often it is pressed", async () => {
    const { getNewest, update, steps } = setUp("coming");
    update.isNeeded(null);
    update.start();
    update.start();
    await Promise.resolve();
    expect(getNewest).toHaveBeenCalledTimes(1);
    expect(steps).toEqual(["needed", "getting"]);
  });

  it("sends to the store where there is nothing to get", async () => {
    const { update } = setUp("none");
    update.isNeeded(null);
    update.start();
    await Promise.resolve();
    expect(update.getStep()).toBe("in_store");
  });

  it("can be asked again when nobody answered, and never sends to the store for that", async () => {
    const { getNewest, update } = setUp("no_answer");
    update.isNeeded(null);
    update.start();
    await Promise.resolve();
    expect(update.getStep()).toBe("not_got");
    update.start();
    expect(getNewest).toHaveBeenCalledTimes(2);
  });
});
