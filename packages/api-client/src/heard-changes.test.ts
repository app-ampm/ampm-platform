import { errors } from "@ampm/core";
import { describe, expect, it, vi } from "vitest";
import { z } from "zod";

import type { ApiClient } from "./client";
import { withHeardChanges } from "./heard-changes";

const schema = z.object({ id: z.string() });
const MADE = { id: "1" };

function clientThat(answer: () => Promise<unknown>) {
  const request = vi.fn(answer);
  const upload = vi.fn(answer);
  const client = { request, upload, get: vi.fn(), mediaUrl: vi.fn() } as unknown as ApiClient;
  const onChange = vi.fn();
  return { heard: withHeardChanges(client, onChange), onChange };
}

describe("withHeardChanges", () => {
  it("tells of a change that was made, and hands its answer on", async () => {
    const { heard, onChange } = clientThat(() => Promise.resolve(MADE));
    await expect(heard.request("/notes/1", { method: "PUT", schema })).resolves.toEqual(MADE);
    expect(onChange.mock.calls).toEqual([["PUT /notes/1", true]]);
  });

  it("tells of one that failed before the page hears of it", async () => {
    const { heard, onChange } = clientThat(() => Promise.reject(errors.internal()));
    const told = heard
      .request("/notes/1", { method: "DELETE", schema })
      .catch(() => onChange.mock.calls.length);
    await expect(told).resolves.toBe(1);
    expect(onChange.mock.calls).toEqual([["DELETE /notes/1", false]]);
  });

  it("tells of an upload, and never of a read", async () => {
    const { heard, onChange } = clientThat(() => Promise.resolve(MADE));
    await heard.request("/notes", { schema });
    await heard.upload("/files", { body: "a", contentType: "text/plain", schema });
    expect(onChange.mock.calls).toEqual([["POST /files", true]]);
  });
});
