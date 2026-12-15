import {
  HOTEL_FORM_FILE_ERRORS,
  hotelFormUploadLimits,
  type HotelFormFileRegistration,
} from "@ampm/core";
import { describe, expect, it, vi } from "vitest";

import type { Env } from "../../../env.js";
import type { AuditService } from "../../../policy/audit.service.js";
import type { ConfigService } from "../../admin/config/config.service.js";
import type { DiskSpaceProbe } from "../../admin/disk-check/disk-space.probe.js";
import {
  formOpenSessions,
  formSession,
  formSubmission,
  formSubmissions,
  formTransactions,
  submittedRequest,
} from "../testing/hotel-form-draft-fixtures.js";
import { FILE_A, FILE_B, formFile } from "../testing/hotel-form-file-fixtures.js";
import { FORM_NOW, FORM_REQUEST_ID } from "../testing/hotel-form-fixtures.js";
import type {
  FileUsage,
  HotelFormFileBudgetsRepository,
} from "./hotel-form-file-budgets.repository.js";
import type { FileRow, HotelFormFilesRepository } from "./hotel-form-files.repository.js";
import { HotelFormFiles } from "./hotel-form-files.service.js";
import type { HotelFormLimits } from "./hotel-form-limits.js";
import type { HotelFormSectionsRepository } from "./hotel-form-sections.repository.js";

/*
 * A request's files as its people manage them (D-197 §2, §3): a register is refused while the server is
 * short of space, for a clashing id, for a replacement of nothing, and past any budget; every change runs
 * under the request's lock with the session checked again and is audited; removing keeps the bytes and
 * spends one of the day's removals; a fact sheet's removal refreshes its section.
 */

const GIB = 1024 * 1024 * 1024;
const LIMITS = hotelFormUploadLimits.parse({});
const NONE: FileUsage = {
  livePhotos: 0,
  liveDocuments: 0,
  retainedBytes: 0,
  removalsToday: 0,
  oldestRemovalToday: null,
  personBytes: 0,
};

function registration(over: Partial<HotelFormFileRegistration> = {}): HotelFormFileRegistration {
  return {
    id: FILE_B,
    slot: "fact_sheet",
    rowId: null,
    name: "fact-sheet.pdf",
    sizeBytes: 4096,
    type: "application/pdf",
    replacesFileId: null,
    ...over,
  };
}

interface Options {
  readonly freeGiB?: number;
  readonly exists?: boolean;
  readonly found?: FileRow | null;
  readonly usage?: Partial<FileUsage>;
  readonly locked?: ReturnType<typeof formSubmission>;
}

function build(options: Options = {}) {
  const files = {
    exists: vi.fn(async () => options.exists ?? false),
    find: vi.fn(async (id: string) => {
      const row = options.found === undefined ? formFile() : options.found;
      return row?.id === id ? row : null;
    }),
    create: vi.fn(async () => formFile({ id: FILE_B, status: "registered", storedAt: null })),
    updateKept: vi.fn(async () => true),
    markRemoved: vi.fn(async () => true),
    countStoredFactSheets: vi.fn(async () => 0),
    transaction: formTransactions().transaction,
  };
  const budgets = {
    usage: vi.fn(async () => ({ ...NONE, ...options.usage })),
    countInSlot: vi.fn(async () => 0),
  };
  const sections = { find: vi.fn(async () => null), setComplete: vi.fn() };
  const submissions = formSubmissions(options.locked ?? formSubmission());
  const allowWrite = vi.fn(async () => undefined);
  const config = {
    get: vi.fn(async (key: string) =>
      key === "storage.disk_guard" ? { warnGiB: 20, floorGiB: 9 } : LIMITS,
    ),
  };
  const measure = vi.fn(async () => ({ freeBytes: (options.freeGiB ?? 50) * GIB, totalBytes: 0 }));
  const audit = { record: vi.fn(async () => undefined) };
  const service = new HotelFormFiles(
    files as unknown as HotelFormFilesRepository,
    budgets as unknown as HotelFormFileBudgetsRepository,
    sections as unknown as HotelFormSectionsRepository,
    submissions.typed,
    formOpenSessions().typed,
    { allowWrite } as unknown as HotelFormLimits,
    config as unknown as ConfigService,
    { measure } as unknown as DiskSpaceProbe,
    audit as unknown as AuditService,
    { STORAGE_LOCAL_DIR: "/data/storage" } as unknown as Env,
  );
  return {
    service,
    files,
    budgets,
    sections,
    audit,
    allowWrite,
    lock: submissions.repository.lock,
  };
}

describe("HotelFormFiles.register", () => {
  it("registers a file under the lock, holding its place for the configured minutes, and audits it", async () => {
    const built = build();
    const view = await built.service.register(formSession(), registration(), FORM_NOW);
    expect(view).toMatchObject({ id: FILE_B, status: "registered", isYours: true });
    expect(built.allowWrite).toHaveBeenCalledWith("files", expect.any(String));
    expect(built.lock).toHaveBeenCalled();
    const [created] = built.files.create.mock.calls[0] as unknown as [{ registeredUntil: Date }];
    expect(created.registeredUntil.getTime() - FORM_NOW.getTime()).toBe(30 * 60_000);
    expect(built.audit.record).toHaveBeenCalledWith(
      expect.objectContaining({ action: "create", entityType: "hotel_info_request_file" }),
      expect.anything(),
    );
  });

  it("refuses with 503 noSpace while the file would leave the server under its floor, reserving nothing", async () => {
    const built = build({ freeGiB: 9 });
    await expect(
      built.service.register(formSession(), registration(), FORM_NOW),
    ).rejects.toMatchObject({
      code: "unavailable",
      message: HOTEL_FORM_FILE_ERRORS.noSpace,
    });
    expect(built.lock).not.toHaveBeenCalled();
  });

  it("answers a repeated register with the file it made, and refuses an id taken otherwise", async () => {
    const earlier = formFile({
      id: FILE_B,
      originalName: "fact-sheet.pdf",
      declaredSizeBytes: 4096,
      declaredType: "application/pdf",
      status: "registered",
    });
    const repeat = build({ found: earlier });
    await expect(
      repeat.service.register(formSession(), registration(), FORM_NOW),
    ).resolves.toMatchObject({
      id: FILE_B,
      status: "registered",
    });
    expect(repeat.files.create).not.toHaveBeenCalled();
    expect(repeat.audit.record).not.toHaveBeenCalled();
    const other = build({ found: earlier });
    await expect(
      other.service.register(formSession(), registration({ sizeBytes: 8192 }), FORM_NOW),
    ).rejects.toMatchObject({ code: "conflict", message: HOTEL_FORM_FILE_ERRORS.idTaken });
    await expect(
      build({ found: null, exists: true }).service.register(
        formSession(),
        registration(),
        FORM_NOW,
      ),
    ).rejects.toMatchObject({ code: "conflict", message: HOTEL_FORM_FILE_ERRORS.idTaken });
  });

  it("refuses a replacement of nothing kept there, and a full budget", async () => {
    const elsewhere = formFile({ id: FILE_A, slot: "food_menu" });
    await expect(
      build({ found: elsewhere }).service.register(
        formSession(),
        registration({ replacesFileId: FILE_A }),
        FORM_NOW,
      ),
    ).rejects.toMatchObject({
      code: "not_found",
      message: HOTEL_FORM_FILE_ERRORS.nothingToReplace,
    });
    await expect(
      build({ usage: { liveDocuments: 20 } }).service.register(
        formSession(),
        registration(),
        FORM_NOW,
      ),
    ).rejects.toMatchObject({ code: "conflict", message: HOTEL_FORM_FILE_ERRORS.documentsFull });
  });

  it("refuses on a request no longer editable, and a session that is read-only, before anything", async () => {
    const locked = build({ locked: submittedRequest() });
    await expect(
      locked.service.register(formSession(), registration(), FORM_NOW),
    ).rejects.toMatchObject({
      code: "conflict",
    });
    expect(locked.files.create).not.toHaveBeenCalled();
    const readOnly = build();
    await expect(
      readOnly.service.register(formSession({ state: "status_only" }), registration(), FORM_NOW),
    ).rejects.toMatchObject({ code: "conflict" });
    expect(readOnly.allowWrite).not.toHaveBeenCalled();
  });
});

describe("HotelFormFiles.update and remove", () => {
  it("captions a kept file, and refuses a file not yet kept with 409 notKept", async () => {
    const built = build();
    await built.service.update(formSession(), FILE_A, { caption: "Lobby" }, FORM_NOW);
    expect(built.files.updateKept).toHaveBeenCalledWith(
      FILE_A,
      FORM_REQUEST_ID,
      { caption: "Lobby" },
      expect.anything(),
    );
    const waiting = build({ found: formFile({ status: "registered", storedAt: null }) });
    await expect(
      waiting.service.update(formSession(), FILE_A, { caption: "Lobby" }, FORM_NOW),
    ).rejects.toMatchObject({ code: "conflict", message: HOTEL_FORM_FILE_ERRORS.notKept });
  });

  it("moves a row's photo only within its slot, to a row with room", async () => {
    const roomPhoto = formFile({ slot: "photo_room", rowId: FILE_A });
    const built = build({ found: roomPhoto });
    built.budgets.countInSlot.mockResolvedValueOnce(6);
    await expect(
      built.service.update(formSession(), FILE_A, { rowId: FILE_B }, FORM_NOW),
    ).rejects.toMatchObject({ code: "conflict", message: HOTEL_FORM_FILE_ERRORS.slotFull });
    await expect(
      build().service.update(formSession(), FILE_A, { rowId: FILE_B }, FORM_NOW),
    ).rejects.toMatchObject({ code: "validation_failed" });
  });

  it("removes a kept fact sheet, refreshing its section, within the day's removals", async () => {
    const built = build();
    await expect(built.service.remove(formSession(), FILE_A, FORM_NOW)).resolves.toEqual({
      id: FILE_A,
      removed: true,
    });
    expect(built.files.markRemoved).toHaveBeenCalled();
    expect(built.sections.find).toHaveBeenCalledWith(
      FORM_REQUEST_ID,
      "fact_sheet_media",
      expect.anything(),
    );
    const spent = build({ usage: { removalsToday: 20, oldestRemovalToday: FORM_NOW } });
    await expect(spent.service.remove(formSession(), FILE_A, FORM_NOW)).rejects.toMatchObject({
      code: "rate_limited",
    });
    expect(spent.files.markRemoved).not.toHaveBeenCalled();
  });

  it("answers 404 for a file removed already, or another request's", async () => {
    const built = build({ found: null });
    await expect(built.service.remove(formSession(), FILE_A, FORM_NOW)).rejects.toMatchObject({
      code: "not_found",
    });
  });
});
