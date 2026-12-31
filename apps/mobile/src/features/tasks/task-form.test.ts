import {
  checkTask,
  draftFromTask,
  functionOptions,
  NONE,
  peopleOptions,
  taskBody,
  taskChanges,
  taskRefusals,
  weddingOptions,
  withWedding,
} from "./task-form";
import {
  KAPOOR,
  MEHENDI,
  optionsFixture,
  PRIYA,
  taskDetailFixture,
  ZOYA,
} from "./tasks.test-utils";

const NOW = new Date("2026-11-06T06:30:00.000Z");
const opened = draftFromTask({
  task: taskDetailFixture({ dueDate: "2026-11-04" }),
  projectId: null,
});

describe("the draft of a task", () => {
  it("starts on the wedding the list is showing, and on none otherwise", () => {
    expect(draftFromTask({ task: null, projectId: KAPOOR.id }).projectId).toBe(KAPOOR.id);
    expect(draftFromTask({ task: null, projectId: null }).projectId).toBe("");
  });

  it("forgets the last wedding's function and person", () => {
    const moved = withWedding(opened, KAPOOR.id);
    expect(moved).toMatchObject({ projectId: KAPOOR.id, functionId: NONE, ownerId: "" });
    expect(withWedding(opened, opened.projectId)).toBe(opened);
  });

  it("sends AMPM's own work on no wedding", () => {
    const body = taskBody({ ...opened, projectId: NONE, functionId: NONE });
    expect(body).toMatchObject({ projectId: null, functionId: null });
  });

  it("sends nothing for an edit that changed nothing", () => {
    expect(taskChanges(opened, opened)).toEqual({});
    expect(taskChanges({ ...opened, day: "", functionId: NONE }, opened)).toEqual({
      dueDate: null,
      functionId: null,
    });
  });
});

describe("checking a task", () => {
  const dayFault = (day: string, time = "") => checkTask({ ...opened, day, time }, opened, NOW).day;

  it("lets a late task keep its day, but not take another that has passed", () => {
    expect(dayFault("2026-11-04")).toBeUndefined();
    expect(dayFault("2026-11-05")).toBe("That day has passed");
    expect(dayFault("2026-11-06")).toBeUndefined();
  });

  it("asks for the day a time is on, and for whole ones", () => {
    expect(dayFault("", "14:00")).toBe("Choose a day too");
    expect(dayFault("2026-13")).toBe("Enter a whole date, like 12 February 2027");
    const time = checkTask({ ...opened, time: "2 pm" }, opened, NOW).time;
    expect(time).toBe("Enter a time, such as 19:30");
  });

  it("puts each refusal on its field and leaves out the rest", () => {
    const details = [
      { path: "ownerUserId", message: "Not theirs" },
      { path: "dueDate", message: "Passed" },
      { path: "elsewhere", message: "Unknown" },
      { message: "No path" },
    ];
    expect(taskRefusals(details)).toEqual({ ownerId: "Not theirs", day: "Passed" });
  });
});

describe("what the form offers", () => {
  it("says who isn't on the wedding's team, and keeps whoever has it", () => {
    const options = optionsFixture();
    const people = peopleOptions(options, { projectId: KAPOOR.id }, undefined);
    expect(people.map(({ description }) => description)).toEqual([
      undefined,
      "Not on this wedding’s team",
    ]);
    const gone = { id: "018f0000-0000-7000-8000-0000000f0999", name: "Gone Person" };
    expect(peopleOptions(options, { projectId: KAPOOR.id }, gone)[0]?.label).toBe("Gone Person");
    // Nobody is on the team of no wedding.
    const own = peopleOptions(options, { projectId: NONE }, undefined);
    expect(own.every(({ description }) => description === undefined)).toBe(true);
    expect(own.map(({ value }) => value)).toEqual([PRIYA.id, ZOYA.id]);
  });

  it("offers no wedding first, where allowed", () => {
    expect(weddingOptions(undefined)).toEqual([]);
    expect(weddingOptions(optionsFixture())[0]?.label).toBe("Ananya & Kabir");
    const all = weddingOptions(optionsFixture({ canBeOnNoWedding: true }));
    expect(all[0]?.label).toBe("No wedding");
  });

  it("keeps the task's own function though it was cancelled since", () => {
    expect(functionOptions([], MEHENDI).map(({ label }) => label)).toEqual([
      "No one function",
      "Mehendi",
    ]);
    expect(functionOptions([MEHENDI], MEHENDI)).toHaveLength(2);
  });
});
