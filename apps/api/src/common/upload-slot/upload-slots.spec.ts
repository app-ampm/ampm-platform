import { describe, expect, it } from "vitest";

import {
  UPLOAD_SLOTS_PER_PRINCIPAL,
  UPLOAD_SLOTS_PER_PROCESS,
  UploadSlots,
  WebhookSlots,
} from "./upload-slots.js";

describe("UploadSlots (D-187)", () => {
  it("holds two uploads per owner and four per process", () => {
    expect([UPLOAD_SLOTS_PER_PRINCIPAL, UPLOAD_SLOTS_PER_PROCESS]).toEqual([2, 4]);
    const slots = new UploadSlots();
    expect(slots.tryTake("user:a")).not.toBeNull();
    expect(slots.tryTake("user:a")).not.toBeNull();
    expect(slots.tryTake("user:a")).toBeNull(); // the owner's two are taken
    expect(slots.tryTake("user:b")).not.toBeNull();
    expect(slots.tryTake("user:c")).not.toBeNull();
    expect(slots.tryTake("user:d")).toBeNull(); // the process's four are taken
    expect(slots.inUse()).toBe(4);
    expect(slots.inUse("user:a")).toBe(2);
  });

  it("keeps one of the four for whoever is signed in, however many visitors send", () => {
    const slots = new UploadSlots();
    const [first] = ["a", "b", "c"].map((from) => slots.tryTake(`session:${from}`, "visitor"));
    expect(slots.tryTake("session:d", "visitor")).toBeNull();
    const staff = slots.tryTake("user:a");
    expect(staff).not.toBeNull();
    expect(slots.tryTake("user:b")).toBeNull();
    staff?.();
    expect(slots.tryTake("session:d", "visitor")).toBeNull();
    first?.();
    expect(slots.tryTake("session:d", "visitor")).not.toBeNull();
  });

  it("counts webhooks apart, eight in all and four from one network (D-439)", () => {
    const slots = new WebhookSlots();
    const taken = ["a", "a", "a", "a", "a", "b", "b", "c", "c", "d"].map((from) =>
      Boolean(slots.tryTake(`ip:${from}`)),
    );
    expect(taken).toEqual([true, true, true, true, false, true, true, true, true, false]);
  });

  it("gives a slot back once, however often its release is called", () => {
    const slots = new UploadSlots();
    const release = slots.tryTake("user:a");
    slots.tryTake("user:b");
    release?.();
    release?.();
    expect(slots.inUse()).toBe(1);
    expect(slots.inUse("user:a")).toBe(0);
    expect(slots.inUse("user:b")).toBe(1);
  });

  it("frees an owner's slot for the next upload", () => {
    const slots = new UploadSlots();
    const first = slots.tryTake("user:a");
    slots.tryTake("user:a");
    first?.();
    expect(slots.tryTake("user:a")).not.toBeNull();
  });

  it("takes one upload's slot against every owner at once, or none (D-197)", () => {
    const slots = new UploadSlots();
    const first = slots.tryTakeAll(["session:a", "request:r"]);
    const second = slots.tryTakeAll(["session:b", "request:r"]);
    expect(first && second).toBeTruthy();
    expect(slots.inUse()).toBe(2);
    expect(slots.tryTakeAll(["session:c", "request:r"])).toBeNull();
    expect(slots.inUse("session:c")).toBe(0);
    first?.();
    first?.();
    expect(slots.inUse("request:r")).toBe(1);
    expect(slots.inUse("session:a")).toBe(0);
    expect(slots.inUse()).toBe(1);
  });
});
