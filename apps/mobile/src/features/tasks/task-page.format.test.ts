import {
  changeHref,
  closedWords,
  commentMeta,
  dueOnPage,
  fileFacts,
  headLine,
  linkedLine,
  stepsDone,
  taskBand,
  titleOfFile,
  waitsWords,
} from "./task-page.format";
import {
  commentFixture,
  fileFixture,
  linkedFixture,
  stepFixture,
  taskDetailFixture,
} from "./tasks.test-utils";

const NOW = new Date("2026-11-06T06:30:00.000Z");

describe("the words of a task's page", () => {
  it("leads to the change it looks at again, where the reader may read it (D-327)", () => {
    const reads = { canOpenWedding: true, readsBudget: false };
    const at = (looksAgainAt: ReturnType<typeof taskDetailFixture>["looksAgainAt"]) =>
      changeHref(taskDetailFixture({ looksAgainAt }), reads);
    expect(at(null)).toBeNull();
    expect(at("wedding_dates")).toMatchObject({ pathname: "/weddings/[projectId]" });
    expect(at("budget_line")).toBeNull();
    const money = taskDetailFixture({ looksAgainAt: "budget_line" });
    expect(changeHref(money, { ...reads, readsBudget: true })).toMatchObject({
      pathname: "/weddings/[projectId]/budget",
    });
  });

  it("says when it is due in full, and who does it by then", () => {
    const task = taskDetailFixture({ dueDate: "2026-11-09", dueTime: "14:00" });
    expect(dueOnPage(task)).toBe("Monday 9 November 2026 at 14:00");
    expect(dueOnPage({ dueDate: null, dueTime: null })).toBeNull();
    const by = "by Monday 9 November at 14:00.";
    expect(headLine(task, undefined)).toBe(`Ananya & Kabir, Mehendi. Priya Manager does it, ${by}`);
    expect(headLine(task, task.owner.id)).toBe(`Ananya & Kabir, Mehendi. You do it, ${by}`);
    const undated = { ...task, wedding: null, dueDate: null, dueTime: null };
    expect(headLine(undated, task.owner.id)).toBe("AMPM. You do it.");
    // Once it is closed, who has to do it is over.
    expect(headLine({ ...task, closedAt: "2026-11-05T09:00:00.000Z" }, undefined)).toBe(
      "Ananya & Kabir, Mehendi",
    );
  });

  it("counts the steps that are done, and says nothing of none", () => {
    expect(stepsDone([])).toBeUndefined();
    expect(stepsDone([stepFixture({ isDone: true }), stepFixture()])).toBe("1 of 2");
  });

  it("says who spoke and when", () => {
    const old = commentFixture({ createdAt: new Date(2026, 9, 1, 12, 0).toISOString() });
    expect(commentMeta(commentFixture(), true, NOW)).toBe("You, today, 09:20");
    expect(commentMeta(old, false, NOW)).toMatch(/^Zoya Creative, .*1 Oct.*, 12:00$/);
  });

  it("names a file as its owner did, without the ending", () => {
    expect(titleOfFile("Hall plan.v2.pdf")).toBe("Hall plan.v2");
    expect(titleOfFile(".pdf")).toBe("File");
    expect(titleOfFile("x".repeat(400))).toHaveLength(255);
    expect(fileFacts(fileFixture())).toBe("PDF, 1.2 MB");
    expect(fileFacts(fileFixture({ sizeBytes: null }))).toBe("PDF");
  });

  it("says who does the other task, and by when", () => {
    expect(linkedLine(linkedFixture())).toBe("Zoya Creative, due Friday 6 November");
    expect(linkedLine(linkedFixture({ dueDate: null }))).toBe("Zoya Creative");
  });
});

describe("the one thing to know first", () => {
  const late = { dueDate: "2026-11-04" };

  it("puts nobody on it before stuck, and stuck before late", () => {
    const stuck = { status: "blocked", blockedReason: "No plan" } as const;
    const all = taskDetailFixture({ ...late, ...stuck, isUnattended: true });
    expect(taskBand(all, NOW)?.about).toBe("nobody");
    const both = taskBand(taskDetailFixture({ ...late, ...stuck }), NOW);
    expect(both).toMatchObject({ title: "Stuck, and two days late", text: "No plan" });
    expect(taskBand(taskDetailFixture(late), NOW)?.about).toBe("late");
  });

  it("has nothing to say of one that is closed, or in good time", () => {
    const closedAt = "2026-11-05T09:00:00.000Z";
    expect(taskBand(taskDetailFixture({ ...late, closedAt }), NOW)).toBeNull();
    expect(taskBand(taskDetailFixture(), NOW)).toBeNull();
    expect(closedWords(taskDetailFixture())).toBeNull();
    expect(closedWords(taskDetailFixture({ status: "cancelled", closedAt }))).toBe(
      "Cancelled on 5 November 2026",
    );
  });

  it("counts only the unfinished tasks that wait for it", () => {
    const done = linkedFixture({ status: "completed" });
    const holdsUp = [linkedFixture(), linkedFixture(), done];
    const band = taskBand(taskDetailFixture({ ...late, links: { waitsFor: [], holdsUp } }), NOW);
    expect(band?.text).toBe("It was due on Wednesday 4 November. Two other tasks wait for it.");
  });

  it("names what it waits for while that is one, and counts them otherwise", () => {
    const waitsFor = [linkedFixture()];
    const one = taskDetailFixture({ waitingFor: 1, links: { waitsFor, holdsUp: [] } });
    expect(waitsWords(one)).toBe("It waits for “Get the fire permit”");
    // Someone who may not see the links still learns that it waits.
    expect(waitsWords(taskDetailFixture({ waitingFor: 1, links: null }))).toBe(
      "It waits for one other task",
    );
    expect(waitsWords(taskDetailFixture({ waitingFor: 2, links: null }))).toBe(
      "It waits for two other tasks",
    );
    expect(waitsWords(taskDetailFixture())).toBeNull();
  });
});
