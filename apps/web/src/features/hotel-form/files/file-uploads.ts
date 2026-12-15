import type { HotelFormFileRegisterCall, HotelFormFileSendCall } from "@ampm/api-client";
import { HOTEL_FORM_FILE_COPY, type HotelFormFileSlot, type HotelFormFileView } from "@ampm/core";

import { asksForSession } from "../refusal";
import { earlyRefusalOf, uploadRefusalOf } from "./upload-refusal";

const COPY = HOTEL_FORM_FILE_COPY;

/** Files sent at once; the rest wait in line, so a phone's connection and the server are not swamped. */
const MAX_SENDING = 2;
/** Times a busy server's Retry-After is followed by itself before the person is asked to try again. */
const MAX_AUTO_RETRIES = 3;

/** Where a file chosen on this page stands until the draft holds it as kept. */
export type UploadPhase = "queued" | "preparing" | "sending" | "checking" | "waiting" | "refused";

/** A file chosen on this page, as the page shows it. */
export interface LocalUpload {
  /** The id the page made, which the API keeps (D-197 §3). */
  readonly id: string;
  readonly slot: HotelFormFileSlot;
  readonly rowId: string | null;
  readonly name: string;
  /** The size being sent: a photo's once it is made smaller. */
  readonly sizeBytes: number;
  readonly replacesFileId: string | null;
  readonly phase: UploadPhase;
  /** Bytes sent so far. */
  readonly sent: number;
  /** Why it was refused, or what happens next. */
  readonly message: string | null;
  /** Whether sending it again may go through: not for a file refused for what it is. */
  readonly canRetry: boolean;
  /** When a busy server's wait ends, on this device's clock. */
  readonly retryAt: number | null;
  /** The browser's own picture of a photo while it is sent (a `blob:` URL). */
  readonly previewUrl: string | null;
}

/** The last thing said about a file, and the slot it was said in, so only that slot's region says it. */
export interface UploadAnnouncement {
  readonly slot: HotelFormFileSlot;
  readonly rowId: string | null;
  readonly text: string;
}

/** What the uploads see: the files chosen here, and the last thing said about one. */
export interface UploadsSnapshot {
  readonly uploads: readonly LocalUpload[];
  readonly announcement: UploadAnnouncement | null;
}

/** An announcement about one file, placed in its slot. */
function saidOf(view: LocalUpload, text: string): UploadAnnouncement {
  return { slot: view.slot, rowId: view.rowId, text };
}

/** What the uploads need from the page: the file routes, the session, and the browser. */
export interface FileUploadsDeps {
  readonly register: (call: HotelFormFileRegisterCall) => Promise<HotelFormFileView>;
  readonly send: (call: HotelFormFileSendCall) => Promise<HotelFormFileView>;
  /** The form session's token, or null while a new code is asked for. */
  readonly session: () => string | null;
  /** A session refused on the way, handed to the flow (which asks for a new code in place). */
  readonly refuseSession: (error: unknown) => void;
  /** The bytes to send for a file: a photo made smaller, a document as it is. */
  readonly prepare: (file: File, slot: HotelFormFileSlot) => Promise<Blob>;
  /** A picture of a photo to show while it is sent, or null; and letting it go. */
  readonly preview: (file: File, slot: HotelFormFileSlot) => string | null;
  readonly release: (url: string) => void;
  readonly newId: () => string;
  readonly now: () => number;
  readonly setTimer: (run: () => void, ms: number) => () => void;
}

interface Entry {
  view: LocalUpload;
  readonly file: File;
  body: Blob | null;
  isRegistered: boolean;
  autoRetries: number;
  cancelTimer: (() => void) | null;
}

/** Where a file goes: its slot, its room or venue row, and the kept file it replaces. */
export interface UploadPlace {
  readonly slot: HotelFormFileSlot;
  readonly rowId: string | null;
  readonly replacesFileId?: string | null | undefined;
}

/**
 * The files chosen on the form's pages (D-197): each is checked, made ready (a photo made smaller),
 * registered and sent with its progress, at most two at a time. A busy server's Retry-After is followed by
 * itself a few times; any other refusal is kept with its words, to try again or dismiss. Once a file is
 * kept it leaves here: the draft holds it. Made once by the layout, so a file keeps going while the
 * person moves between sections; dropped when the form is forgotten.
 *
 *   const uploads = new FileUploads(deps); uploads.start({ slot: "food_menu", rowId: null }, files);
 */
export class FileUploads {
  private readonly entries = new Map<string, Entry>();
  private readonly listeners = new Set<() => void>();
  private current: UploadsSnapshot = { uploads: [], announcement: null };

  constructor(private readonly deps: FileUploadsDeps) {}

  readonly subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };

  readonly snapshot = (): UploadsSnapshot => this.current;

  /** Files chosen for a place: each refused at once with its reason (and said), or put in line to send. */
  start(place: UploadPlace, files: readonly File[]): void {
    for (const file of files) {
      const refusal = earlyRefusalOf(place.slot, file);
      const view: LocalUpload = {
        id: this.deps.newId(),
        slot: place.slot,
        rowId: place.rowId,
        name: file.name,
        sizeBytes: file.size,
        replacesFileId: place.replacesFileId ?? null,
        phase: refusal === null ? "queued" : "refused",
        sent: 0,
        message: refusal,
        canRetry: false,
        retryAt: null,
        previewUrl: refusal === null ? this.deps.preview(file, place.slot) : null,
      };
      this.entries.set(view.id, {
        view,
        file,
        body: null,
        isRegistered: false,
        autoRetries: 0,
        cancelTimer: null,
      });
      if (refusal !== null)
        this.current = {
          ...this.current,
          announcement: saidOf(view, COPY.refusedNamed(file.name)),
        };
    }
    this.publish();
    this.pump();
  }

  /** A refused or waiting file sent again now. */
  retry(id: string): void {
    const entry = this.entries.get(id);
    const isRetryable = entry?.view.phase === "waiting" || entry?.view.canRetry === true;
    if (entry === undefined || !isRetryable) return;
    entry.cancelTimer?.();
    entry.cancelTimer = null;
    entry.autoRetries = 0;
    this.update(entry, { phase: "queued", message: null, canRetry: false, retryAt: null, sent: 0 });
    this.pump();
  }

  /** A refused file put away. */
  dismiss(id: string): void {
    const entry = this.entries.get(id);
    if (entry === undefined || entry.view.phase !== "refused") return;
    this.forget(entry);
    this.publish();
  }

  /** Everything forgotten: signed out, or someone else signed in. */
  readonly drop = (): void => {
    for (const entry of this.entries.values()) this.forget(entry);
    this.current = { uploads: [], announcement: null };
    this.listeners.forEach((listener) => listener());
  };

  /** Starts files in line while fewer than two are on their way. */
  private pump(): void {
    const busy = [...this.entries.values()].filter(({ view }) =>
      ["preparing", "sending", "checking"].includes(view.phase),
    ).length;
    const waiting = [...this.entries.values()].filter(({ view }) => view.phase === "queued");
    for (const entry of waiting.slice(0, Math.max(0, MAX_SENDING - busy))) void this.run(entry);
  }

  /** One file's way: made ready, registered (once), sent; kept, waiting or refused. */
  private async run(entry: Entry): Promise<void> {
    const sessionToken = this.deps.session();
    if (sessionToken === null) return this.refuse(entry, COPY.needsCode);
    try {
      this.update(entry, { phase: "preparing" });
      entry.body ??= await this.deps.prepare(entry.file, entry.view.slot);
      this.update(entry, { phase: "sending", sizeBytes: entry.body.size, sent: 0 });
      await this.registerOnce(entry, sessionToken);
      await this.deps.send({
        sessionToken,
        fileId: entry.view.id,
        body: entry.body,
        onProgress: (sent, total) =>
          this.update(entry, { phase: sent >= total ? "checking" : "sending", sent }),
      });
      this.kept(entry);
    } catch (error) {
      this.failed(entry, error);
    } finally {
      this.pump();
    }
  }

  private async registerOnce(entry: Entry, sessionToken: string): Promise<void> {
    if (entry.isRegistered || entry.body === null) return;
    const { view } = entry;
    await this.deps.register({
      sessionToken,
      file: {
        id: view.id,
        slot: view.slot,
        rowId: view.rowId,
        name: view.name,
        sizeBytes: entry.body.size,
        type: entry.file.type || null,
        replacesFileId: view.replacesFileId,
      },
    });
    entry.isRegistered = true;
  }

  private kept(entry: Entry): void {
    this.forget(entry);
    this.current = {
      ...this.current,
      announcement: saidOf(entry.view, COPY.kept(entry.view.name)),
    };
    this.publish();
  }

  /** A refusal: the session's goes to the flow; a busy server's is waited out; any other is kept. */
  private failed(entry: Entry, error: unknown): void {
    const refusal = uploadRefusalOf(error);
    if (asksForSession(refusal)) {
      this.deps.refuseSession(error);
      return this.refuse(entry, COPY.needsCode);
    }
    if (refusal.kind === "wait" && entry.autoRetries < MAX_AUTO_RETRIES) {
      entry.autoRetries += 1;
      const ms = refusal.seconds * 1000;
      entry.cancelTimer = this.deps.setTimer(() => {
        entry.cancelTimer = null;
        this.update(entry, { phase: "queued", retryAt: null, message: null });
        this.pump();
      }, ms);
      const message = COPY.waitingNote(refusal.seconds);
      this.update(entry, { phase: "waiting", retryAt: this.deps.now() + ms, message });
      return;
    }
    this.refuse(entry, refusal.message, refusal.kind !== "field");
  }

  private refuse(entry: Entry, message: string, canRetry = true): void {
    this.update(entry, { phase: "refused", message, canRetry, retryAt: null });
    const text = COPY.refusedNamed(entry.view.name);
    this.current = { ...this.current, announcement: saidOf(entry.view, text) };
    this.publish();
  }

  private forget(entry: Entry): void {
    entry.cancelTimer?.();
    if (entry.view.previewUrl !== null) this.deps.release(entry.view.previewUrl);
    this.entries.delete(entry.view.id);
  }

  private update(entry: Entry, change: Partial<LocalUpload>): void {
    if (!this.entries.has(entry.view.id)) return;
    entry.view = { ...entry.view, ...change };
    this.publish();
  }

  private publish(): void {
    const uploads = [...this.entries.values()].map((entry) => entry.view);
    this.current = { uploads, announcement: this.current.announcement };
    this.listeners.forEach((listener) => listener());
  }
}
