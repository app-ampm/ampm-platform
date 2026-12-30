import {
  AppError,
  CONTRACT_HEADER,
  DEVICE_ID_HEADER,
  deviceId,
  errors,
  isApiFailure,
  MAX_RETRY_AFTER_SECONDS,
  UNATTENDED_HEADER,
  type ApiEnvelope,
  type ErrorCode,
  type NewPhoneChange,
} from "@ampm/core";
import type { ZodType } from "zod";

import type { KeptDay, NewPhonePhoto } from "./kept-answers";
import {
  CHANGE_PATIENCE_MS,
  READ_PATIENCE_MS,
  UPLOAD_PATIENCE_MS,
  UPLOAD_STALL_MS,
} from "./patience";
import { readAnswer, type Asked, type OnOutdated } from "./read-answer";

export interface ApiClientOptions {
  readonly baseUrl: string;
  /** The current access token, or null when signed out. */
  readonly getAccessToken?: (() => Promise<string | null> | string | null) | undefined;
  readonly fetch?: typeof fetch | undefined;
  /**
   * Where the app keeps its device id (D-232): sent on every request, sign-ins included, and replaced by
   * one the API hands back in `x-ampm-device` (a sign-in that sent none gets one).
   *
   *   createApiClient({ baseUrl, deviceIds: { read: readDeviceId, keep: keepDeviceId } })
   */
  readonly deviceIds?: DeviceIdStore | undefined;
  /**
   * Told of each request whether AMPM answered it, a failure included; false says the connection may be
   * gone. Not told of a request the app cancelled.
   *
   *   createApiClient({ baseUrl, onAnswered: watch.heard })
   */
  readonly onAnswered?: ((isAnswered: boolean) => void) | undefined;
  /**
   * On a phone: whether somebody is using the app. What it asks while nobody is says so (`x-ampm-unattended`), and
   * doesn't keep the sign-in from ending when it isn't used (D-415).
   *
   *   createApiClient({ baseUrl, isAttended: () => Date.now() - lastTouch < QUARTER_HOUR })
   */
  readonly isAttended?: (() => boolean) | undefined;
  /**
   * The contract this app was written for (`CONTRACT` of @ampm/core), sent on every request, so that the API can say it
   * is too old (D-462). The website sends none: it is as new as its page.
   */
  readonly contract?: number | undefined;
  /**
   * Told when the API is ahead of this app: an answer it can't read, for the error tracker, or null when the API said
   * so itself. The call fails with `app_outdated`.
   */
  readonly onOutdated?: OnOutdated | undefined;
}

/** The app's device id store: what it holds now, and keeping a new one. */
export interface DeviceIdStore {
  readonly read: () => Promise<string | null> | string | null;
  readonly keep: (id: string) => Promise<void> | void;
}

export interface RequestOptions<T> {
  readonly method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE" | undefined;
  readonly body?: unknown;
  /** The response schema from @ampm/core; the data is parsed through it, never trusted raw. */
  readonly schema: ZodType<T>;
  readonly signal?: AbortSignal | undefined;
  /**
   * Send no Bearer token: for the sign-in calls, which act as nobody yet. A held token is stale by then,
   * and on the test box `/_api/auth/dev-login*` sits behind the site's Basic-Auth, where an explicit
   * Bearer header replaces the browser's password: Apache logs each try as a failed login and fail2ban
   * bans the IP after five.
   *
   *   api.request("/auth/dev-login", { method: "POST", body, schema: devLoginResponse, anonymous: true })
   */
  readonly anonymous?: boolean | undefined;
  /**
   * Send this Bearer instead of the session's: activation presents a provider access token that is not
   * yet the app's session, since the invitee has no linked account until activation succeeds. Ignored on
   * an `anonymous` request.
   *
   *   api.request("/auth/activate", { method: "POST", body, schema: activateResponse, accessToken })
   */
  readonly accessToken?: string | undefined;
  /**
   * Ask the browser to finish the request even if the page goes meanwhile (fetch's `keepalive`): a save
   * made as the page is hidden or closed. The browser takes at most 64 KiB of such bodies at once, so the
   * caller sends it only for a body that fits.
   *
   *   api.request(path, { method: "PUT", body, schema, accessToken, keepalive: true })
   */
  readonly keepalive?: boolean | undefined;
  /**
   * Give up after this many milliseconds, as if there were no signal: for a request that has something to fall back on
   * (what a phone keeps, or its own list of changes to send, D-412). Without it a read waits 20 seconds and a change a
   * minute (D-463).
   *
   *   api.request(path, { schema, patienceMs: 6_000 })
   */
  readonly patienceMs?: number | undefined;
  /**
   * Only an answer AMPM gives now, never one the app keeps for when there is no signal (`withKeptAnswers`): for what
   * refreshes the kept ones.
   */
  readonly isFresh?: boolean | undefined;
}

export interface UploadOptions<T> {
  /** The raw bytes to send (a File/Blob on web, or an ArrayBuffer/Uint8Array). */
  readonly body: BodyInit;
  /** The content type to send them as; for the media upload path this is `application/octet-stream`. */
  readonly contentType: string;
  /** The response schema; the upload still returns the API's `{ data }` envelope. */
  readonly schema: ZodType<T>;
  readonly signal?: AbortSignal | undefined;
  /** A token to send instead of the signed-in user's (the hotel form's session, `hfs_…`, D-197). */
  readonly accessToken?: string | undefined;
  /**
   * Told the bytes sent so far and the total as the upload goes (D-197: the form's progress bar). The
   * upload then goes through XMLHttpRequest, the only browser API that reports upload progress; where
   * there is none (native, tests) it goes through fetch and reports only its end.
   *
   *   api.upload(path, { body: file, contentType, schema, accessToken, onProgress: (sent, total) => … })
   */
  readonly onProgress?: ((sentBytes: number, totalBytes: number) => void) | undefined;
  /** Give up after this many milliseconds, as if there were no signal (`RequestOptions.patienceMs`); else five minutes. */
  readonly patienceMs?: number | undefined;
}

/** What a sent request answered: its status and Retry-After, and its body read as JSON (null if not). */
interface Answered {
  readonly ok: boolean;
  readonly status: number;
  readonly retryAfter: string | null;
  readonly envelope: ApiEnvelope<unknown> | null;
}

/** What became of a change that went through the phone's own list (D-413). */
export interface ThroughPhone {
  /** AMPM hasn't got it yet: it is kept on this phone, and goes out when there is a signal. */
  readonly isWaiting: boolean;
}

export interface ApiClient {
  /**
   * On a phone that keeps its owner's weddings: makes a change through the phone's own list, with or without a signal
   * (`throughPhone`, D-413). Null where the phone doesn't keep the wedding it is of.
   */
  readonly change?: ((made: NewPhoneChange) => Promise<ThroughPhone | null>) | undefined;
  /** On such a phone: keeps a photo and sends it, now or when there is a signal (D-416). Null as for a change. */
  readonly photo?: ((made: NewPhonePhoto) => Promise<ThroughPhone | null>) | undefined;
  /** On such a phone: how its own list stands (`usePhoneStanding`). */
  readonly held?: Pick<KeptDay, "standing" | "seen" | "unsent"> | undefined;
  request<T>(path: string, options: RequestOptions<T>): Promise<T>;
  get<T>(path: string, schema: ZodType<T>, signal?: AbortSignal): Promise<T>;
  /**
   * POST raw bytes at a chosen content type (the media byte-upload path, AC-20), keeping the Bearer auth
   * and the `{ data }` envelope response. Unlike {@link request} it does not JSON-encode the body.
   */
  upload<T>(path: string, options: UploadOptions<T>): Promise<T>;
  /**
   * Resolve a signed media URL — or a minted document link (`/documents/links/…`, D-132) — to an absolute
   * one against the API base. The API signs media downloads as a root-relative `/media/blob?…` (feature
   * 9.3); where the API is reached under a prefix — the test box serves
   * it at `/_api` — an `<Image>` must load it from the API base, not the app's own origin, or the browser
   * fetches the SPA shell instead of the picture. A relative URL (starts with `/`) is prefixed with the base;
   * an absolute URL (an S3/CDN link, feature 6.4) and an empty value pass through unchanged.
   */
  mediaUrl(url: string | null | undefined): string | null;
}

const DELAY_SECONDS = /^\d+$/;

/** What a failure says when its answer had no envelope to read: the client words it, since nobody else did. */
const UNWORDED_FAILURE = "Something went wrong on our side. Try again in a minute.";

/**
 * Whether a failure is one the API never worded: its answer had no envelope to read (a proxy's or a
 * gateway's own page, such as Plesk's HTML 403), so the error carries this client's general words and the
 * answer's `status`. A page with words of its own for it uses those.
 *
 * @example
 * if (isUnwordedFailure(error)) showNotice(COPY.errors.unexpected);
 */
export function isUnwordedFailure(error: { readonly message: string }): boolean {
  return error.message === UNWORDED_FAILURE;
}

/**
 * A `Retry-After` header as whole seconds from `now` (RFC 9110 §10.2.3): delay-seconds as they stand, an
 * HTTP date as the seconds until it (0 once it is past), either cut to a day (`MAX_RETRY_AFTER_SECONDS`) so
 * a page never counts down longer. Undefined without the header or when it reads as neither. The API sends
 * delay-seconds (D-189 §3); a proxy in front of it may send a date.
 *
 * @example
 * retryAfterSecondsOf("30"); // 30
 * retryAfterSecondsOf(null); // undefined
 */
export function retryAfterSecondsOf(
  header: string | null,
  now: number = Date.now(),
): number | undefined {
  const value = header?.trim() ?? "";
  const atMostADay = (seconds: number): number => Math.min(seconds, MAX_RETRY_AFTER_SECONDS);
  if (DELAY_SECONDS.test(value)) return atMostADay(Number.parseInt(value, 10));
  // A bare number that is not delay-seconds ("-5", "1.5") is malformed, never a date.
  if (value === "" || /^[\d.+-]+$/.test(value)) return undefined;
  const at = Date.parse(value);
  return Number.isNaN(at) ? undefined : atMostADay(Math.max(0, Math.ceil((at - now) / 1000)));
}

/** The error of an answer the API did not write. Its status stays on it, for the log. */
function unwordedFailure(status: number, retryAfterSeconds: number | undefined): AppError {
  const code: ErrorCode = status >= 500 ? "internal" : "validation_failed";
  return new AppError(code, UNWORDED_FAILURE, undefined, status, retryAfterSeconds);
}

/**
 * The one way the apps talk to the API (api.md): the envelope is unwrapped, failures become
 * `AppError` with the API's code (and the seconds of its `Retry-After`, when it sends one, as
 * `retryAfterSeconds`), a network failure becomes `network_error`, and every success is validated
 * against the shared schema.
 */
/** Unwraps an answered envelope, maps a failure to AppError, and validates the data against the schema. */
function settle<T>(
  { ok, status, retryAfter, envelope }: Answered,
  schema: ZodType<T>,
  asked: Asked,
  onOutdated: OnOutdated | undefined,
): T {
  if (!ok || envelope === null || isApiFailure(envelope)) {
    const failure = envelope && isApiFailure(envelope) ? envelope.error : null;
    const retryIn = retryAfterSecondsOf(retryAfter);
    if (!failure) throw unwordedFailure(status, retryIn);
    if (failure.code === "app_outdated") onOutdated?.(null);
    throw new AppError(failure.code, failure.message, failure.details, undefined, retryIn);
  }
  return readAnswer(schema, envelope.data, asked, onOutdated);
}

/** Those that ended because nobody could wait any longer. */
const GIVEN_UP = new WeakSet<Error>();

function giveUp(): AppError {
  const error = errors.network();
  GIVEN_UP.add(error);
  return error;
}

/** Whether the app gave up waiting for this answer (D-463): asking again at once would only wait as long again. */
export const isGivenUp = (error: Error): boolean => GIVEN_UP.has(error);

/** Ends a request that takes longer than its caller can wait, or that its caller ends. */
function startWait(patienceMs: number, callers: AbortSignal | null | undefined) {
  const controller = new AbortController();
  let isOver = false;
  const end = (): void => controller.abort();
  const timer = setTimeout(() => {
    isOver = true;
    end();
  }, patienceMs);
  callers?.addEventListener("abort", end, { once: true });
  if (callers?.aborted) end();
  const stop = (): void => {
    clearTimeout(timer);
    callers?.removeEventListener("abort", end);
  };
  return { signal: controller.signal, isOver: () => isOver, stop };
}

/** An upload XMLHttpRequest sends, reporting its progress. */
interface ProgressUpload {
  readonly url: string;
  readonly headers: Record<string, string>;
  readonly body: BodyInit;
  readonly signal: AbortSignal | undefined;
  readonly onProgress: (sentBytes: number, totalBytes: number) => void;
  readonly onAnswered: ApiClientOptions["onAnswered"];
}

/** POSTs the body through XMLHttpRequest, telling its progress; a failure to reach the API is network. */
function sendWithProgress(upload: ProgressUpload): Promise<Answered> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", upload.url);
    for (const [name, value] of Object.entries(upload.headers)) xhr.setRequestHeader(name, value);
    let stalled: ReturnType<typeof setTimeout> | undefined;
    const isMoving = (): void => {
      clearTimeout(stalled);
      stalled = setTimeout(() => {
        reject(giveUp());
        upload.onAnswered?.(false);
        xhr.abort();
      }, UPLOAD_STALL_MS);
    };
    xhr.onloadend = () => clearTimeout(stalled);
    xhr.upload.onprogress = (event) => {
      isMoving();
      if (event.lengthComputable) upload.onProgress(event.loaded, event.total);
    };
    xhr.onload = () => {
      upload.onAnswered?.(true);
      resolve(answeredBy(xhr));
    };
    xhr.onerror = () => {
      upload.onAnswered?.(false);
      reject(errors.network());
    };
    xhr.onabort = () => reject(new DOMException("The upload was cancelled", "AbortError"));
    upload.signal?.addEventListener("abort", () => xhr.abort(), { once: true });
    if (upload.signal?.aborted) xhr.abort();
    // XMLHttpRequest sends every BodyInit fetch does but a ReadableStream, which no caller sends.
    else {
      isMoving();
      xhr.send(upload.body as XMLHttpRequestBodyInit);
    }
  });
}

/** A body read as the API's envelope, or null when it is not JSON. */
function envelopeOf(text: string): ApiEnvelope<unknown> | null {
  try {
    return JSON.parse(text) as ApiEnvelope<unknown>;
  } catch {
    return null;
  }
}

function answeredBy(xhr: XMLHttpRequest): Answered {
  const envelope = envelopeOf(xhr.responseText);
  const ok = xhr.status >= 200 && xhr.status < 300;
  return { ok, status: xhr.status, retryAfter: xhr.getResponseHeader("retry-after"), envelope };
}

export function createApiClient(options: ApiClientOptions): ApiClient {
  const doFetch = options.fetch ?? fetch;
  const base = options.baseUrl.replace(/\/+$/, "");

  async function authHeaders(
    extra: Record<string, string>,
    anonymous = false,
    accessToken?: string,
  ): Promise<Record<string, string>> {
    const headers: Record<string, string> = { accept: "application/json", ...extra };
    const device = options.deviceIds ? await options.deviceIds.read() : null;
    if (device) headers[DEVICE_ID_HEADER] = device;
    if (options.isAttended?.() === false) headers[UNATTENDED_HEADER] = "1";
    if (options.contract !== undefined) headers[CONTRACT_HEADER] = String(options.contract);
    if (anonymous) return headers;
    const token = accessToken ?? (options.getAccessToken ? await options.getAccessToken() : null);
    if (token) headers["authorization"] = `Bearer ${token}`;
    return headers;
  }

  /** Fetch, unwrap the envelope, map a failure to AppError, and validate the data against the schema. */
  async function run<T>(
    path: string,
    { patienceMs, ...init }: RequestInit & { readonly patienceMs: number },
    schema: ZodType<T>,
  ): Promise<T> {
    const wait = startWait(patienceMs, init.signal);
    let response: Response;
    let envelope: ApiEnvelope<unknown> | null;
    try {
      response = await doFetch(`${base}${path}`, { ...init, signal: wait.signal });
      envelope = (await response.json().catch(() => null)) as ApiEnvelope<unknown> | null;
      // A bad signal can stall after the first line of an answer: half of one is none.
      if (wait.signal.aborted) throw errors.network();
    } catch {
      if (!init.signal?.aborted) options.onAnswered?.(false);
      throw wait.isOver() ? giveUp() : errors.network();
    } finally {
      wait.stop();
    }
    options.onAnswered?.(true);
    const issued = deviceId.safeParse(response.headers.get(DEVICE_ID_HEADER));
    if (issued.success && options.deviceIds) await options.deviceIds.keep(issued.data);
    const retryAfter = response.headers.get("retry-after");
    const answered = { ok: response.ok, status: response.status, retryAfter, envelope };
    return settle(answered, schema, { method: init.method ?? "GET", path }, options.onOutdated);
  }

  async function upload<T>(path: string, sent: UploadOptions<T>): Promise<T> {
    const { body, contentType, schema, signal, accessToken, onProgress } = sent;
    const { patienceMs = UPLOAD_PATIENCE_MS } = sent;
    const headers = await authHeaders({ "content-type": contentType }, false, accessToken);
    if (onProgress && typeof XMLHttpRequest !== "undefined") {
      const { onAnswered } = options;
      const upload = { url: `${base}${path}`, headers, body, signal, onProgress, onAnswered };
      const answered = await sendWithProgress(upload);
      return settle(answered, schema, { method: "POST", path }, options.onOutdated);
    }
    const init = { method: "POST", headers, body, ...(signal ? { signal } : {}), patienceMs };
    return run(path, init, schema);
  }

  async function request<T>(
    path: string,
    {
      method = "GET",
      body,
      schema,
      signal,
      anonymous = false,
      accessToken,
      keepalive,
      patienceMs = method === "GET" ? READ_PATIENCE_MS : CHANGE_PATIENCE_MS,
    }: RequestOptions<T>,
  ): Promise<T> {
    const headers = await authHeaders(
      body === undefined ? {} : { "content-type": "application/json" },
      anonymous,
      accessToken,
    );
    return run(
      path,
      {
        method,
        headers,
        ...(body === undefined ? {} : { body: JSON.stringify(body) }),
        ...(signal ? { signal } : {}),
        ...(keepalive ? { keepalive: true } : {}),
        patienceMs,
      },
      schema,
    );
  }

  function mediaUrl(url: string | null | undefined): string | null {
    if (!url) return null;
    // Root-relative (`/media/blob…`) resolves against the API base; an absolute URL — including a
    // protocol-relative `//host/…` (an S3/CDN link, feature 6.4) — is already loadable and passes through.
    return url.startsWith("/") && !url.startsWith("//") ? `${base}${url}` : url;
  }

  return {
    request,
    get: (path, schema, signal) => request(path, { schema, signal }),
    upload,
    mediaUrl,
  };
}
