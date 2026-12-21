import { scrubText } from "@ampm/core";

import type { TrackedError } from "./error-tracker.js";
import { stackFrames, type StackFrame } from "./stack-frames.js";

/** Where a DSN sends events, and the public key that lets them in. */
export interface SentryDsn {
  readonly url: string;
  readonly key: string;
}

/** What each event says of the process that sends it. */
export interface EventOrigin {
  readonly environment: string;
  readonly release?: string | undefined;
}

/**
 * A DSN (`http://<key>@<host>/<project>`) as its envelope address and key.
 *
 * @example
 * parseDsn("http://abc@glitchtip:8000/1"); // { url: "http://glitchtip:8000/api/1/envelope/", key: "abc" }
 */
export function parseDsn(dsn: string): SentryDsn {
  const { protocol, host, username, pathname } = new URL(dsn);
  const project = pathname.replace(/\//g, "");
  if (!username || !/^\d+$/.test(project)) throw new Error("SENTRY_DSN names no key or project");
  return { url: `${protocol}//${host}/api/${project}/envelope/`, key: username };
}

/** Prisma's messages quote the query with its values; their last line alone says what went wrong. */
function safeMessage({ name, message }: TrackedError): string {
  const text = name.startsWith("Prisma") ? (message.trim().split("\n").at(-1) ?? "") : message;
  return scrubText(text).slice(0, 500);
}

/** The fields as text, scrubbed one by one. */
function safeFields(fields: TrackedError["fields"]): Record<string, string> {
  return Object.fromEntries(
    Object.entries(fields ?? {}).map(([key, value]) => [
      key,
      scrubText(typeof value === "string" ? value : (JSON.stringify(value) ?? "")).slice(0, 500),
    ]),
  );
}

/**
 * What makes two errors one issue: on the server, the same kind of error thrown from the same place in
 * AMPM's own code. A browser's bundle has few lines and new names in every release, so there, and without
 * a stack, it is the words.
 */
function placeOf(isServer: boolean, frames: readonly StackFrame[], words: string): string {
  const thrower = frames.findLast((frame) => frame.in_app) ?? frames.at(-1);
  if (!isServer || !thrower) return words;
  return `${thrower.filename}:${thrower.function}:${thrower.lineno}`;
}

/** The error as an event in Sentry's format, which GlitchTip reads. */
export function sentryEvent(error: TrackedError, origin: EventOrigin, id: string, at: Date) {
  const frames = stackFrames(error.stack);
  const value = safeMessage(error);
  const isServer = error.source === "api" || error.source === "worker";
  return {
    event_id: id,
    timestamp: at.toISOString(),
    platform: isServer ? "node" : "javascript",
    level: "error",
    environment: origin.environment,
    ...(origin.release ? { release: origin.release } : {}),
    transaction: error.event,
    tags: { source: error.source, event: error.event },
    extra: safeFields(error.fields),
    ...(error.userId ? { user: { id: error.userId } } : {}),
    exception: {
      values: [{ type: error.name, value, ...(frames.length ? { stacktrace: { frames } } : {}) }],
    },
    fingerprint: [error.source, error.event, error.name, placeOf(isServer, frames, value)],
  };
}

/** The event wrapped as an envelope: three lines of JSON (develop.sentry.dev, "Envelopes"). */
export function envelopeOf(event: ReturnType<typeof sentryEvent>, at: Date): string {
  const header = { event_id: event.event_id, sent_at: at.toISOString() };
  return [header, { type: "event" }, event].map((line) => JSON.stringify(line)).join("\n");
}
