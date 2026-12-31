import type * as ReactQuery from "@tanstack/react-query";
import { QueryClient } from "@tanstack/react-query";
import type { HotelFormDraftView, HotelFormFileView } from "@ampm/core";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { createApiClient } from "../client";
import { HOTEL_FORM_DRAFT_QUERY_KEY } from "./use-hotel-form";
import {
  hotelFormFileCalls,
  useRegisterHotelFormFile,
  useRemoveHotelFormFile,
  useSendHotelFormFile,
  useUpdateHotelFormFile,
} from "./use-hotel-form-files";
import { DRAFT, SESSION } from "./use-hotel-form-draft.test-fixtures";

/*
 * The hotel form's files (D-197 §3): what the four calls send, as whom, and what the hooks cache.
 */

interface MutationSeen {
  readonly mutationFn: (variables: unknown) => Promise<unknown>;
  readonly onSuccess?: (data: unknown, variables: unknown) => unknown;
  readonly onError?: (error: unknown, variables: unknown) => unknown;
}

const hooks = vi.hoisted(() => ({ options: [] as MutationSeen[] }));
const cache = new QueryClient();

vi.mock("@tanstack/react-query", async (importOriginal) => ({
  ...(await importOriginal<typeof ReactQuery>()),
  useMutation: (options: MutationSeen) => {
    hooks.options.push(options);
    return options;
  },
  useQueryClient: () => cache,
}));

vi.mock("../provider", () => ({ useApiClient: () => ({}) }));

const FILE_ID = "0192f3a0-7d3e-7b1a-9c2f-0000000000f1";
const OLD_ID = "0192f3a0-7d3e-7b1a-9c2f-0000000000f2";

function file(overrides: Partial<HotelFormFileView> = {}): HotelFormFileView {
  return {
    id: FILE_ID,
    slot: "fact_sheet",
    rowId: null,
    name: "fact-sheet.pdf",
    caption: null,
    status: "registered",
    rejection: null,
    sizeBytes: 2048,
    kind: null,
    uploadedBy: "Synthetic Person",
    isYours: true,
    registeredAt: "2026-11-26T09:30:00.000Z",
    storedAt: null,
    replacesFileId: null,
    thumbnailUrl: null,
    ...overrides,
  };
}

interface Sent {
  readonly url: string;
  readonly method: string | undefined;
  readonly headers: Record<string, string>;
  readonly body: unknown;
}

const wire = { sent: [] as Sent[], answer: null as unknown };

const api = createApiClient({
  baseUrl: "https://api.example.test/_api",
  getAccessToken: () => "staff-session-token",
  fetch: async (input, init) => {
    wire.sent.push({
      url: String(input),
      method: init?.method,
      headers: { ...(init?.headers as Record<string, string>) },
      body: typeof init?.body === "string" ? JSON.parse(init.body) : init?.body,
    });
    return new Response(JSON.stringify({ data: wire.answer }), { status: 200 });
  },
});

const cachedFiles = () =>
  cache.getQueryData<HotelFormDraftView>(HOTEL_FORM_DRAFT_QUERY_KEY)?.files ?? [];

beforeEach(() => {
  hooks.options.length = 0;
  wire.sent.length = 0;
  cache.clear();
});

describe("the file calls", () => {
  const calls = hotelFormFileCalls(api);
  const route = (sent: Sent | undefined) => [sent?.method, sent?.url.split("/_api")[1]];

  it("register, send, change and remove with the form session as the Bearer", async () => {
    const registration = {
      id: FILE_ID,
      slot: "fact_sheet" as const,
      rowId: null,
      name: "fact-sheet.pdf",
      sizeBytes: 2048,
      type: "application/pdf",
      replacesFileId: null,
    };
    wire.answer = file();
    await calls.register({ sessionToken: SESSION, file: registration });
    const body = new Blob([new Uint8Array(4)]);
    await calls.send({ sessionToken: SESSION, fileId: FILE_ID, body });
    await calls.update({ sessionToken: SESSION, fileId: FILE_ID, change: { caption: "Lobby" } });
    wire.answer = { id: FILE_ID, removed: true };
    await calls.remove({ sessionToken: SESSION, fileId: FILE_ID });
    expect(wire.sent.map(route)).toEqual([
      ["POST", "/hotel-form/files"],
      ["POST", `/hotel-form/files/${FILE_ID}/content`],
      ["PATCH", `/hotel-form/files/${FILE_ID}`],
      ["DELETE", `/hotel-form/files/${FILE_ID}`],
    ]);
    expect(wire.sent.every((sent) => sent.headers["authorization"] === `Bearer ${SESSION}`)).toBe(
      true,
    );
    expect(wire.sent[0]?.body).toEqual(registration);
    expect(wire.sent[1]?.headers["content-type"]).toBe("application/octet-stream");
    expect(wire.sent[1]?.body).toBe(body);
  });

  it("leave out of an answer what is more than the file's view", async () => {
    wire.answer = { ...file(), storageKey: "hotel_info_request/x" };
    await expect(
      calls.update({ sessionToken: SESSION, fileId: FILE_ID, change: { caption: null } }),
    ).resolves.toEqual(file());
  });
});

describe("the file hooks keep the cached draft's files", () => {
  it("add a registered file, then swap in the kept one, retiring the file it replaces", async () => {
    const old = file({ id: OLD_ID, status: "stored", storedAt: "2026-11-25T09:00:00.000Z" });
    cache.setQueryData(HOTEL_FORM_DRAFT_QUERY_KEY, { ...DRAFT, files: [old] });
    useRegisterHotelFormFile();
    useSendHotelFormFile();
    const [register, send] = hooks.options;
    register?.onSuccess?.(file({ replacesFileId: OLD_ID }), {});
    expect(cachedFiles().map((f) => [f.id, f.status])).toEqual([
      [OLD_ID, "stored"],
      [FILE_ID, "registered"],
    ]);
    const kept = file({ status: "stored", replacesFileId: OLD_ID, kind: "pdf" });
    await send?.onSuccess?.(kept, {});
    expect(cachedFiles()).toEqual([kept]);
    expect(cache.getQueryState(HOTEL_FORM_DRAFT_QUERY_KEY)?.isInvalidated).toBe(true);
  });

  it("keep a photo's thumbnail when its caption's answer carries none", () => {
    const shown = file({ status: "stored", thumbnailUrl: "/media/thumb?sig=1" });
    cache.setQueryData(HOTEL_FORM_DRAFT_QUERY_KEY, { ...DRAFT, files: [shown] });
    useUpdateHotelFormFile();
    const [update] = hooks.options;
    void update?.onSuccess?.({ ...shown, caption: "Lobby", thumbnailUrl: null }, {});
    expect(cachedFiles()).toEqual([{ ...shown, caption: "Lobby" }]);
  });

  it("read the draft again after a refused send, and drop a removed file", async () => {
    cache.setQueryData(HOTEL_FORM_DRAFT_QUERY_KEY, { ...DRAFT, files: [file()] });
    useSendHotelFormFile();
    useRemoveHotelFormFile();
    const [send, remove] = hooks.options;
    await send?.onError?.(new Error("refused"), {});
    expect(cache.getQueryState(HOTEL_FORM_DRAFT_QUERY_KEY)?.isInvalidated).toBe(true);
    await remove?.onSuccess?.({ id: FILE_ID, removed: true }, {});
    expect(cachedFiles()).toEqual([]);
  });
});
