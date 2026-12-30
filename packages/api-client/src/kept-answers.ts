import { onlineManager } from "@tanstack/react-query";
import {
  isAppError,
  type AppError,
  type DayPerson,
  type ErrorCode,
  type NewPhoneChange,
  type PhoneChange,
  type PhoneChangeAnswer,
} from "@ampm/core";
import { z } from "zod";

import type { ApiClient, RequestOptions } from "./client";
import { KEPT_PATIENCE_MS } from "./patience";
import { readAnswer, readLeniently, type OnOutdated } from "./read-answer";

/** One reading of an address the app may keep the answer of. */
export interface KeptRead {
  /** What was last answered there, with what waits to be sent; null where nothing is kept or may be read any more. */
  readonly last: { readonly data: unknown } | null;
  /** Keeps an answer. Gives it back with what was changed on this phone and AMPM hasn't heard of; undefined for as it is. */
  readonly answered: (data: unknown) => Promise<unknown>;
  readonly refused: (error: AppError) => void;
}

/**
 * Where an app keeps what AMPM answered, for when there is no signal (D-412). It alone knows what it keeps, for whom and
 * for how long: `open` says null for every address it has nothing to do with. What it opened before somebody signed out
 * keeps nothing after.
 */
export interface KeptAnswers {
  readonly open: (path: string) => Promise<KeptRead | null>;
}

/** What waits to be sent, the oldest first, and who made it. */
export interface WaitingChanges {
  readonly changes: readonly PhoneChange[];
  readonly by: DayPerson;
  /** The same as they were kept, one that this version of the app can't read any more included. */
  readonly toSend: readonly { readonly id: string }[];
}

/** What became of a change, and whether whoever made it was there to be told. */
export interface DecidedChange extends PhoneChangeAnswer {
  readonly isTold: boolean;
}

/** A photo of an incident as it is taken on a phone (D-416). */
export interface NewPhonePhoto {
  readonly projectId: string;
  readonly incidentId: string;
  /** The picture itself, as a JPEG in base64: that is how it lies in the phone's file. */
  readonly base64: string;
}

/** One that waits for a signal. */
export interface PhonePhoto extends NewPhonePhoto {
  readonly id: string;
  readonly takenAt: string;
  readonly madeBy: string;
}

/** The photos taken on a phone that AMPM hasn't got yet, beside the list of changes: each is sent by itself. */
export interface KeptPhotos {
  /** `full` where the phone holds as many as it may; null where it doesn't keep the wedding, or can't write it down. */
  readonly put: (made: NewPhonePhoto) => Promise<"kept" | "full" | null>;
  /** The one that waits the longest, but for these; none of an incident that waits to be reported itself. */
  readonly next: (passedOver: readonly string[]) => Promise<PhonePhoto | null>;
  /** AMPM has it, or won't have it and says why. */
  readonly decided: (id: string, refusal: string | null) => Promise<unknown>;
}

/** One change as whoever made it reads of it. */
export interface KeptChange {
  readonly id: string;
  /** Null for one that this version of the app can't read any more. */
  readonly change: PhoneChange | null;
  /** What it is of, as its page called it, and the wedding; null where the phone doesn't know. */
  readonly name: string | null;
  readonly wedding: string | null;
  /** There for a photo, which is no change: of which incident, and when it was taken. */
  readonly photo?: Pick<PhonePhoto, "incidentId" | "takenAt"> | undefined;
}

/** What is still to be said of a phone's own list, for whoever holds it. */
export interface PhoneStanding {
  /** When AMPM last answered. */
  readonly heardAt: string;
  /** When whoever is signed in has to sign in again, however much they use the app; null until AMPM has said. */
  readonly signInEndsAt: string | null;
  /** How many weddings open without a signal now. */
  readonly opens: number;
  /** What AMPM hasn't got yet, the oldest first. */
  readonly waiting: readonly KeptChange[];
  /** What it didn't take while nobody was there to be told, with its words. */
  readonly notTaken: readonly (KeptChange & { readonly message: string })[];
}

/** Something about what is kept that the pages must hear of. */
export type KeptNews =
  /** Something waits that didn't, or waits no more. */
  | { readonly kind: "changes" }
  /** A wedding is no longer to be read here, or none is: nobody is signed in, or too long has passed without a signal. */
  | { readonly kind: "gone"; readonly projectId: string | null };

/** All that a phone keeps of its owner's weddings: AMPM's answers (D-412), and the changes made on it (D-413). */
export interface KeptDay extends KeptAnswers {
  /** Keeps a change until AMPM has decided it. Null where this phone doesn't keep its wedding, or can't write it down. */
  readonly put: (
    made: NewPhoneChange,
  ) => Promise<{ readonly change: PhoneChange; readonly by: DayPerson } | null>;
  /** Null while nobody it could be of is known to be signed in. */
  readonly waiting: () => Promise<WaitingChanges | null>;
  readonly decided: (answers: readonly DecidedChange[]) => Promise<unknown>;
  readonly photos: KeptPhotos;
  /** How the list stands; null while it is nobody's. */
  readonly standing: () => Promise<PhoneStanding | null>;
  /**
   * How many changes only this phone has, also while nobody is known to be signed in: a session that ended leaves them.
   * Null when the phone can't say.
   */
  readonly unsent: () => Promise<number | null>;
  /** Whoever made these has read that they weren't taken. */
  readonly seen: (ids: readonly string[]) => Promise<unknown>;
  /** AMPM says that nobody is signed in any more. */
  readonly signedOut: () => void;
  readonly subscribe: (told: (news: KeptNews) => void) => () => void;
}

export interface KeptOptions {
  /** An answer from what is kept was shown: it is to be read again as soon as AMPM can be reached. */
  readonly onOld?: (() => void) | undefined;
  /** The session's own token was refused, whatever was asked with it. */
  readonly onSignedOut?: (() => void) | undefined;
  /** As for `createApiClient`: this client reads the answers of what it asks. */
  readonly onOutdated?: OnOutdated | undefined;
}

/** No answer at all, or none while AMPM starts again. Any other failure is an answer of its own. */
const OUT_OF_REACH: readonly ErrorCode[] = ["network_error", "unavailable"];

const anything = z.unknown();

/** A read that falls back on what is kept. */
async function readKept<T>(
  client: ApiClient,
  kept: KeptAnswers,
  path: string,
  options: RequestOptions<T>,
  { onOld, onOutdated }: KeptOptions,
): Promise<T> {
  const opened = await kept.open(path).catch(() => null);
  if (opened === null) return client.request(path, options);
  const held =
    options.isFresh || !opened.last ? null : readLeniently(options.schema, opened.last.data);
  const old = held?.success ? { data: held.data } : null;
  const showOld = (shown: { readonly data: T }): T => {
    onOld?.();
    return shown.data;
  };
  if (old && !onlineManager.isOnline()) return showOld(old);
  let data: unknown;
  try {
    const patienceMs = old ? KEPT_PATIENCE_MS : options.patienceMs;
    data = await client.request(path, { ...options, schema: anything, patienceMs });
  } catch (error) {
    if (options.signal?.aborted || !isAppError(error)) throw error;
    if (!OUT_OF_REACH.includes(error.code)) opened.refused(error);
    else if (old) return showOld(old);
    throw error;
  }
  const answer = readAnswer(options.schema, data, { method: "GET", path }, onOutdated);
  const withWaiting = readLeniently(options.schema, await opened.answered(data));
  return withWaiting.success ? withWaiting.data : answer;
}

/**
 * A client whose reads fall back on what the app keeps when AMPM can't be reached. What is known to be out of reach isn't
 * asked for first. A kept answer that this version of the app can't read counts as none.
 *
 *   const client = withKeptAnswers(createApiClient(options), DAY_KEEPER);
 */
export function withKeptAnswers(
  client: ApiClient,
  kept: KeptAnswers,
  told: KeptOptions = {},
): ApiClient {
  /** Tells when it is the session itself that was refused, and not somebody still signing in. */
  const heeded = async <T>(asked: Promise<T>): Promise<T> => {
    try {
      return await asked;
    } catch (error) {
      if (isAppError(error) && error.code === "unauthenticated") told.onSignedOut?.();
      throw error;
    }
  };
  const request = <T>(path: string, options: RequestOptions<T>): Promise<T> => {
    const isTheirs = options.anonymous !== true && options.accessToken === undefined;
    if (!isTheirs) return client.request(path, options);
    const isRead = options.method === undefined || options.method === "GET";
    return heeded(
      isRead ? readKept(client, kept, path, options, told) : client.request(path, options),
    );
  };
  return {
    ...client,
    request,
    get: (path, schema, signal) => request(path, { schema, signal }),
    upload: (path, options) => {
      const sent = client.upload(path, options);
      return options.accessToken === undefined ? heeded(sent) : sent;
    },
  };
}
