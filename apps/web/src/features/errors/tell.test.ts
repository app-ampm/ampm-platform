import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

import { errorTeller, tellPageError } from "./tell";

describe("telling of an error (D-254, D-468)", () => {
  const send = vi.fn(async (_url: string, _init: RequestInit) => Response.json({ data: {} }));
  const told = () => send.mock.calls.map(([url, init]) => [url, JSON.parse(String(init.body))]);

  // Before what telling takes loads, since the client keeps the fetch it finds then.
  beforeAll(async () => {
    vi.stubGlobal("fetch", send);
    await Promise.all([import("./error-log"), import("./error-reporter")]);
  });
  beforeEach(() => void send.mockClear());
  afterAll(() => void vi.unstubAllGlobals());

  it("reports what nothing caught, once what that takes has loaded", async () => {
    errorTeller.report("window", new RangeError("too deep"));
    await vi.waitFor(() => expect(told()).toHaveLength(1));
    expect(told()[0]).toMatchObject([
      expect.stringMatching(/\/error-reports$/),
      { source: "site", scope: "window", name: "RangeError", message: "too deep" },
    ]);
  });

  it("reports what a boundary caught", async () => {
    tellPageError("root", new Error("the frame fell"));
    await vi.waitFor(() => expect(told()).toHaveLength(1));
    expect(told()[0]?.[1]).toMatchObject({ scope: "root", message: "the frame fell" });
  });
});
