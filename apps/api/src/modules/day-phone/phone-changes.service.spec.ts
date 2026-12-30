import { Reflector } from "@nestjs/core";
import { errors, phoneChange, type PhoneChange } from "@ampm/core";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { ChangedMeanwhile } from "../../common/as-seen.js";
import type { AppLogger } from "../../common/logger.service.js";
import type { Principal } from "../../policy/principal.types.js";
import type { WeddingRecords } from "../projects/wedding-records.service.js";
import { PhoneChangeTakers } from "./phone-change-takers.js";
import type { PhoneChangesRepository } from "./phone-changes.repository.js";
import { PhoneChanges } from "./phone-changes.service.js";

const id = (n: number) => `0192f1a0-0000-7000-8000-00000000000${n}`;
const NOW = new Date("2027-02-13T15:00:00.000Z");
const PRINCIPAL = { type: "staff", userId: id(9) } as unknown as Principal;

/** A check marked: which change, and of which check. */
const mark = (n: number, check: number): PhoneChange => ({
  ...{ id: id(n), projectId: id(8), happenedAt: "2027-02-13T14:05:00.000Z" },
  ...{ kind: "check_mark", recordId: id(check), seen: "pending" },
  body: { status: "done", blockedReason: null },
});

type WriteDown = (tx: never) => Promise<void>;
const take = vi.fn(async (_who: Principal, _change: PhoneChange, writeDown: WriteDown) =>
  writeDown("tx" as never),
);
const keepWords = vi.fn(async () => undefined);
const add = vi.fn(async (_row: object, _tx?: unknown): Promise<boolean> => true);
const addNotTaken = vi.fn(async (_row: object): Promise<boolean> => true);
const error = vi.fn();
const changes = new PhoneChanges(
  { readable: async () => ({}) } as unknown as WeddingRecords,
  { take, keepWords } as unknown as PhoneChangeTakers,
  { find: async () => null, add, addNotTaken } as unknown as PhoneChangesRepository,
  { error } as unknown as AppLogger,
);
const send = async (...sent: readonly PhoneChange[]) => sendAs(id(9), ...sent);
const sendAs = async (madeBy: string, ...sent: readonly PhoneChange[]) => {
  const request = { sentAt: NOW.toISOString(), madeBy, changes: [...sent] };
  const { answers } = await changes.take(PRINCIPAL, request, NOW);
  return answers.map(({ outcome }) => outcome);
};

beforeEach(() => vi.clearAllMocks());

describe("a phone's changes, one after another (D-413)", () => {
  it("leaves what could not be decided for later, with all that follows on the same record", async () => {
    take.mockRejectedValueOnce(new Error("the database went away"));
    expect(await send(mark(1, 5), mark(2, 6), mark(3, 5))).toEqual(["later", "applied", "later"]);
    expect(take.mock.calls.map(([, change]) => change.id)).toEqual([id(1), id(2)]);
    expect(add).toHaveBeenCalledTimes(1);
    expect(error).toHaveBeenCalledWith(
      "day_phone.change_undecided",
      { kind: "check_mark", change: id(1) },
      expect.any(Error),
    );
  });

  it("goes on past a clash and a refusal, which are final", async () => {
    take.mockRejectedValueOnce(new ChangedMeanwhile("blocked"));
    take.mockRejectedValueOnce(errors.forbidden("This isn’t yours to say"));
    expect(await send(mark(1, 5), mark(2, 5), mark(3, 5))).toEqual([
      ...["clashed", "refused", "applied"],
    ]);
    expect(addNotTaken.mock.calls.map(([row]) => row)).toMatchObject([
      { outcome: "clashed", stands: "blocked", request: mark(1, 5) },
      { outcome: "refused", stands: null, message: "This isn’t yours to say" },
    ]);
    // One that is made is written down in the transaction that makes it, and nowhere else.
    expect(add.mock.calls).toMatchObject([[{ outcome: "applied" }, "tx"]]);
    expect(add.mock.calls[0]?.[0]).not.toHaveProperty("request");
  });

  it("writes a time that can't be down as when AMPM heard of it", async () => {
    take.mockRejectedValueOnce(errors.notFound());
    const [far, before] = ["9999-01-01T00:00:00.000Z", "0001-01-01T00:00:00.000Z"];
    await send({ ...mark(1, 5), happenedAt: far }, { ...mark(2, 6), happenedAt: before });
    const heard = { happenedAt: NOW };
    expect(addNotTaken.mock.calls[0]?.[0]).toMatchObject({
      ...heard,
      request: { happenedAt: NOW.toISOString() },
    });
    expect(add.mock.calls[0]?.[0]).toMatchObject(heard);
  });

  it("makes one that was sent twice at once only once, and answers it the next time", async () => {
    add.mockResolvedValueOnce(false);
    expect(await send(mark(1, 5), mark(2, 6))).toEqual(["later", "applied"]);
    expect(error).not.toHaveBeenCalled();
  });

  it("takes nothing of a list that comes with somebody else's sign-in", async () => {
    expect(await sendAs(id(7), mark(1, 5), mark(2, 6))).toEqual(["later", "later"]);
    expect(take).not.toHaveBeenCalled();
  });

  it("asks later again where AMPM is only busy", async () => {
    take.mockRejectedValueOnce(errors.unavailable());
    expect(await send(mark(1, 5))).toEqual(["later"]);
  });
});

describe("what each kind of change asks for", () => {
  const unused = undefined as never;
  const takers = new PhoneChangeTakers(
    ...([new Reflector(), unused, unused, unused, unused] as const),
    ...([unused, unused, unused, unused, unused, unused] as const),
  );

  it("is the permission of its own route", () => {
    const kinds = phoneChange.options.map((option) => option.shape.kind.value);
    const keys = Object.fromEntries(kinds.map((kind) => [kind, takers.requirementOf(kind).key]));
    expect(keys).toEqual({
      check_mark: "functions.readiness_checklist_items.update",
      cue_move: "functions.run_show_items.read",
      cues_shift: "functions.run_show_items.create",
      shift_move: "tasks.staff_assignments.read",
      incident_report: "tasks.incidents.create",
      incident_note: "tasks.incidents.create",
      incident_move: "tasks.incidents.read",
      incident_give: "tasks.incidents.update",
      task_move: "tasks.tasks.update",
      arrival_mark: "rooms.travel_segments.update",
      guests_in: "guests.function_check_ins.update",
    });
  });
});
