// @vitest-environment jsdom
import { act } from "react";
import { HOTEL_FORM_FILE_COPY, type HotelFormDraftView, type HotelFormFileView } from "@ampm/core";
import { buttonNamed, byId, mount, press, type Mounted } from "@ampm/web-forms/testing";
import { afterEach, describe, expect, it, vi } from "vitest";

import { DRAFT } from "../draft.test-fixtures";
import { SESSION, signedInSite } from "../screen.test-utils";
import { FileSlot } from "./file-slot";
import { FileUploads, type FileUploadsDeps } from "./file-uploads";
import { withApi } from "./files.test-utils";

/* An upload field on the page (D-197): choosing files, the room left, Remove and a photo's caption. */

const COPY = HOTEL_FORM_FILE_COPY;

const kept = (overrides: Partial<HotelFormFileView> = {}): HotelFormFileView => ({
  id: "0192f3a0-0000-4000-8000-000000000001",
  slot: "fact_sheet",
  rowId: null,
  name: "fact-sheet.pdf",
  caption: null,
  status: "stored",
  rejection: null,
  sizeBytes: 2048,
  kind: "pdf",
  uploadedBy: "Asha Rao",
  isYours: true,
  registeredAt: "2026-12-15T10:00:00.000Z",
  storedAt: "2026-12-15T10:00:01.000Z",
  replacesFileId: null,
  thumbnailUrl: null,
  ...overrides,
});

/** What the fake API was asked: each call's method, path, bearer and body. */
const wire: { sent: { method: string; path: string; bearer: string | null; body: unknown }[] } = {
  sent: [],
};

const fakeFetch: typeof fetch = async (input, init) => {
  const url = new URL(
    typeof input === "string" ? input : input instanceof URL ? input.href : input.url,
  );
  const headers = new Headers(init?.headers);
  wire.sent.push({
    method: init?.method ?? "GET",
    path: url.pathname,
    bearer: headers.get("authorization"),
    body: typeof init?.body === "string" ? JSON.parse(init.body) : null,
  });
  const fileId = url.pathname.split("/").at(-1) ?? "";
  const data =
    init?.method === "DELETE" ? { id: fileId, removed: true } : kept({ caption: "Lobby at dusk" });
  return new Response(JSON.stringify({ data }), {
    status: 200,
    headers: { "content-type": "application/json" },
  });
};

/** Uploads whose register and send never answer: the field shows what it has chosen. */
const quietUploads = () =>
  new FileUploads({
    register: () => new Promise(() => undefined),
    send: () => new Promise(() => undefined),
    session: () => SESSION,
    refuseSession: vi.fn(),
    prepare: async (file) => file,
    preview: () => null,
    release: vi.fn(),
    newId: () => crypto.randomUUID(),
    now: () => Date.now(),
    setTimer: () => () => undefined,
  } satisfies FileUploadsDeps);

let mounted: Mounted | null = null;
afterEach(() => {
  mounted?.unmount();
  mounted = null;
  wire.sent = [];
});

async function showSlot(
  draft: HotelFormDraftView,
  slot: "fact_sheet" | "photo_property",
  uploads: FileUploads | null = quietUploads(),
) {
  const site = { ...signedInSite(draft), uploads: uploads ?? undefined };
  mounted = await mount(
    withApi(<FileSlot site={site} draft={draft} place={{ slot, rowId: null }} />, fakeFetch),
  );
  return mounted.host;
}

async function choose(host: HTMLElement, files: File[]) {
  const input = host.querySelector<HTMLInputElement>("fieldset > div > input[type=file]");
  if (input === null) throw new Error("No chooser");
  Object.defineProperty(input, "files", { value: files, configurable: true });
  await act(async () => input.dispatchEvent(new Event("change", { bubbles: true })));
}

const pdf = (name: string) => new File(["%PDF-1.7"], name, { type: "application/pdf" });

describe("FileSlot", () => {
  it("says what the slot takes, and shows a file chosen on its way", async () => {
    const host = await showSlot(DRAFT, "fact_sheet");
    expect(host.textContent).toContain("PDF up to 20 MB, or PowerPoint up to 25 MB.");
    await choose(host, [pdf("sheet.pdf")]);
    expect(host.textContent).toContain("sheet.pdf");
    expect(host.textContent).toMatch(/Sending \d+%|Getting ready/);
  });

  it("refuses a choice larger than the room left, sending nothing", async () => {
    const uploads = quietUploads();
    const host = await showSlot({ ...DRAFT, files: [kept()] }, "fact_sheet", uploads);
    await choose(host, [pdf("a.pdf"), pdf("b.pdf")]);
    expect(byId("hf-files-fact_sheet-error").textContent).toBe(COPY.tooManyChosen(1));
    expect(uploads.snapshot().uploads).toEqual([]);
  });

  it("gives the chooser way to the cap's words once the slot is full", async () => {
    const files = [kept(), kept({ id: "0192f3a0-0000-4000-8000-000000000002", name: "b.pdf" })];
    const host = await showSlot({ ...DRAFT, files }, "fact_sheet");
    expect(document.getElementById("hf-files-fact_sheet-choose")).toBeNull();
    expect(host.textContent).toContain(COPY.full(2, false));
  });

  it("says what happened to a file only in its own slot's polite region", async () => {
    const uploads = quietUploads();
    const site = { ...signedInSite(DRAFT), uploads };
    mounted = await mount(
      withApi(
        <>
          <FileSlot site={site} draft={DRAFT} place={{ slot: "fact_sheet", rowId: null }} />
          <FileSlot site={site} draft={DRAFT} place={{ slot: "floor_plan", rowId: null }} />
        </>,
        fakeFetch,
      ),
    );
    await choose(mounted.host, [new File(["x"], "rates.xlsx", { type: "" })]);
    const said = [...mounted.host.querySelectorAll("[aria-live=polite]")].map((p) => p.textContent);
    expect(said).toEqual([COPY.refusedNamed("rates.xlsx"), ""]);
  });

  it("lists the draft's files only, with no chooser, without the layout's uploads", async () => {
    const host = await showSlot({ ...DRAFT, files: [kept()] }, "fact_sheet", null);
    expect(host.textContent).toContain("fact-sheet.pdf");
    expect(host.textContent).not.toContain(COPY.replace);
    expect(document.getElementById("hf-files-fact_sheet-choose")).toBeNull();
  });

  it("removes a kept file inside the session, and says so", async () => {
    const host = await showSlot({ ...DRAFT, files: [kept()] }, "fact_sheet");
    await press(buttonNamed(host, COPY.remove));
    await act(async () => undefined);
    expect(wire.sent[0]).toMatchObject({
      method: "DELETE",
      path: "/hotel-form/files/0192f3a0-0000-4000-8000-000000000001",
      bearer: `Bearer ${SESSION}`,
    });
    expect(host.querySelector("[aria-live=polite]")?.textContent).toBe(
      COPY.removed("fact-sheet.pdf"),
    );
  });

  it("saves a kept photo's caption when the person leaves it", async () => {
    const photo = kept({ slot: "photo_property", kind: "jpeg", name: "lobby.jpg" });
    await showSlot({ ...DRAFT, files: [photo] }, "photo_property");
    const field = byId(`hf-caption-${photo.id}`);
    if (!(field instanceof HTMLInputElement)) throw new Error("No caption field");
    await act(async () => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set?.call(
        field,
        "  Lobby at dusk ",
      );
      field.dispatchEvent(new Event("input", { bubbles: true }));
    });
    await act(async () => field.dispatchEvent(new FocusEvent("focusout", { bubbles: true })));
    await act(async () => undefined);
    expect(wire.sent[0]).toMatchObject({
      method: "PATCH",
      path: `/hotel-form/files/${photo.id}`,
      body: { caption: "Lobby at dusk" },
    });
  });
});
