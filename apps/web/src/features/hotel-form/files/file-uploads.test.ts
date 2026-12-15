import type { HotelFormFileRegisterCall, HotelFormFileSendCall } from "@ampm/api-client";
import {
  AppError,
  HOTEL_FORM_FILE_COPY,
  HOTEL_FORM_FILE_ERRORS,
  HOTEL_FORM_REFUSAL_REASON_PATH,
  UPLOAD_REFUSAL_MESSAGES,
  errors,
  type HotelFormFileView,
} from "@ampm/core";
import { describe, expect, it, vi } from "vitest";

import { FileUploads, type FileUploadsDeps } from "./file-uploads";

/* The form's uploads (D-197): checked, registered, sent with progress, two at a time; waits and refusals. */

const COPY = HOTEL_FORM_FILE_COPY;
const SESSION = "hfs_test";
const MENU = { slot: "food_menu", rowId: null } as const;

const fileNamed = (name: string, type = "application/pdf", size = 1000): File =>
  new File([new Uint8Array(size)], name, { type });

const keptView = (id: string, name: string): HotelFormFileView => ({
  id,
  slot: "food_menu",
  rowId: null,
  name,
  caption: null,
  status: "stored",
  rejection: null,
  sizeBytes: 1000,
  kind: "pdf",
  uploadedBy: "Asha Rao",
  isYours: true,
  registeredAt: "2026-12-15T10:00:00.000Z",
  storedAt: "2026-12-15T10:00:01.000Z",
  replacesFileId: null,
  thumbnailUrl: null,
});

/** A send held open until the test settles it. */
interface HeldSend {
  readonly call: HotelFormFileSendCall;
  readonly resolve: (view: HotelFormFileView) => void;
  readonly reject: (error: unknown) => void;
}

function harness(overrides: Partial<FileUploadsDeps> = {}) {
  const sends: HeldSend[] = [];
  const timers: { run: () => void; ms: number }[] = [];
  let ids = 0;
  const deps: FileUploadsDeps = {
    register: vi.fn(async (call: HotelFormFileRegisterCall) => ({
      ...keptView(call.file.id, call.file.name),
      status: "registered" as const,
    })),
    send: vi.fn(
      (call: HotelFormFileSendCall) =>
        new Promise<HotelFormFileView>((resolve, reject) => sends.push({ call, resolve, reject })),
    ),
    session: () => SESSION,
    refuseSession: vi.fn(),
    prepare: async (file: File) => file,
    preview: () => null,
    release: vi.fn(),
    newId: () => `0192f3a0-7d3e-4b1a-9c2f-${String((ids += 1)).padStart(12, "0")}`,
    now: () => 1_000_000,
    setTimer: (run, ms) => {
      timers.push({ run, ms });
      return () => undefined;
    },
    ...overrides,
  };
  return { uploads: new FileUploads(deps), deps, sends, timers };
}

const settle = () => new Promise((resolve) => setTimeout(resolve, 0));
const phases = (uploads: FileUploads) => uploads.snapshot().uploads.map((upload) => upload.phase);

describe("FileUploads", () => {
  it("registers a file with the page's id and its size, then sends it inside the session", async () => {
    const { uploads, deps, sends } = harness();
    uploads.start(MENU, [fileNamed("menu.pdf")]);
    await settle();
    expect(deps.register).toHaveBeenCalledWith({
      sessionToken: SESSION,
      file: {
        id: "0192f3a0-7d3e-4b1a-9c2f-000000000001",
        slot: "food_menu",
        rowId: null,
        name: "menu.pdf",
        sizeBytes: 1000,
        type: "application/pdf",
        replacesFileId: null,
      },
    });
    expect(sends[0]?.call.fileId).toBe("0192f3a0-7d3e-4b1a-9c2f-000000000001");
    expect(sends[0]?.call.sessionToken).toBe(SESSION);
  });

  it("tells progress, then Checking once every byte is sent, then lets the kept file go", async () => {
    const { uploads, sends } = harness();
    uploads.start(MENU, [fileNamed("menu.pdf")]);
    await settle();
    sends[0]?.call.onProgress?.(400, 1000);
    expect(uploads.snapshot().uploads[0]).toMatchObject({ phase: "sending", sent: 400 });
    sends[0]?.call.onProgress?.(1000, 1000);
    expect(phases(uploads)).toEqual(["checking"]);
    sends[0]?.resolve(keptView("0192f3a0-7d3e-4b1a-9c2f-000000000001", "menu.pdf"));
    await settle();
    expect(uploads.snapshot()).toEqual({
      uploads: [],
      announcement: { slot: "food_menu", rowId: null, text: COPY.kept("menu.pdf") },
    });
  });

  it("sends two at a time, the rest in line until one is done", async () => {
    const { uploads, sends } = harness();
    uploads.start(MENU, [fileNamed("a.pdf"), fileNamed("b.pdf"), fileNamed("c.pdf")]);
    await settle();
    expect(sends).toHaveLength(2);
    expect(phases(uploads)).toEqual(["sending", "sending", "queued"]);
    sends[0]?.resolve(keptView(sends[0].call.fileId, "a.pdf"));
    await settle();
    expect(sends).toHaveLength(3);
  });

  it("refuses at once, sending nothing, a file of a kind the field does not take", async () => {
    const { uploads, deps } = harness();
    uploads.start({ slot: "fact_sheet", rowId: null }, [fileNamed("menu.xlsx", "")]);
    await settle();
    expect(deps.register).not.toHaveBeenCalled();
    expect(uploads.snapshot().uploads[0]).toMatchObject({
      phase: "refused",
      message: "This field takes PDF or PowerPoint.",
      canRetry: false,
    });
  });

  it("follows a busy server's Retry-After by itself, then sends again without registering twice", async () => {
    const { uploads, deps, sends, timers } = harness();
    uploads.start(MENU, [fileNamed("menu.pdf")]);
    await settle();
    sends[0]?.reject(new AppError("unavailable", "Busy", undefined, 503, 30));
    await settle();
    expect(uploads.snapshot().uploads[0]).toMatchObject({
      phase: "waiting",
      retryAt: 1_030_000,
      message: COPY.waitingNote(30),
    });
    expect(timers[0]?.ms).toBe(30_000);
    timers[0]?.run();
    await settle();
    expect(sends).toHaveLength(2);
    expect(deps.register).toHaveBeenCalledOnce();
  });

  it("keeps a file refused for what it is with the API's reason, and lets it be dismissed", async () => {
    const { uploads, sends } = harness();
    uploads.start(MENU, [fileNamed("menu.pdf")]);
    await settle();
    const message = UPLOAD_REFUSAL_MESSAGES.macros;
    sends[0]?.reject(new AppError("validation_failed", message, [{ path: "file", message }]));
    await settle();
    const [refused] = uploads.snapshot().uploads;
    expect(refused).toMatchObject({ phase: "refused", message, canRetry: false });
    expect(uploads.snapshot().announcement?.text).toBe(COPY.refusedNamed("menu.pdf"));
    uploads.dismiss(refused?.id ?? "");
    expect(uploads.snapshot().uploads).toEqual([]);
  });

  it("keeps a full field's refusal in the API's words, and sends it again on Try again", async () => {
    const register = vi
      .fn()
      .mockRejectedValueOnce(errors.conflict(HOTEL_FORM_FILE_ERRORS.slotFull))
      .mockImplementation(async (call: HotelFormFileRegisterCall) =>
        keptView(call.file.id, call.file.name),
      );
    const { uploads, sends } = harness({ register });
    uploads.start(MENU, [fileNamed("menu.pdf")]);
    await settle();
    const [refused] = uploads.snapshot().uploads;
    expect(refused).toMatchObject({ message: HOTEL_FORM_FILE_ERRORS.slotFull, canRetry: true });
    uploads.retry(refused?.id ?? "");
    await settle();
    expect(register).toHaveBeenCalledTimes(2);
    expect(sends).toHaveLength(1);
  });

  it("hands an ended session to the flow and asks for a new code on the file", async () => {
    const ended = new AppError("unauthenticated", "Your session has ended.", [
      { path: HOTEL_FORM_REFUSAL_REASON_PATH, message: "session_expired" },
    ]);
    const { uploads, deps } = harness({ register: vi.fn().mockRejectedValue(ended) });
    uploads.start(MENU, [fileNamed("menu.pdf")]);
    await settle();
    expect(deps.refuseSession).toHaveBeenCalledWith(ended);
    expect(uploads.snapshot().uploads[0]?.message).toBe(COPY.needsCode);
  });

  it("says a file no longer waiting in the API's words, never as the link gone", async () => {
    const { uploads, deps, sends } = harness();
    uploads.start(MENU, [fileNamed("menu.pdf")]);
    await settle();
    sends[0]?.reject(errors.notFound());
    await settle();
    expect(deps.refuseSession).not.toHaveBeenCalled();
    expect(uploads.snapshot().uploads[0]?.message).toBe(HOTEL_FORM_FILE_ERRORS.notWaiting);
  });

  it("forgets every file, letting go of its picture, when the form is forgotten", async () => {
    const release = vi.fn();
    const { uploads } = harness({ preview: () => "blob:photo", release });
    uploads.start({ slot: "photo_property", rowId: null }, [fileNamed("lobby.jpg", "image/jpeg")]);
    uploads.drop();
    expect(uploads.snapshot().uploads).toEqual([]);
    expect(release).toHaveBeenCalledWith("blob:photo");
  });
});
