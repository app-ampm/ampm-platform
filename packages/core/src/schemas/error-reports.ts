import { z } from "zod";

import { scrubText } from "../scrub-text";

const NAME_MAX = 100;
const MESSAGE_MAX = 500;
const STACK_MAX = 8000;
const PATH_MAX = 200;

/**
 * Where it was caught: a screen's or the whole app's boundary, a website page or its frame, the browser
 * window (an error nothing caught), or the website's own server.
 */
export const errorReportScope = z.enum(["screen", "app", "page", "root", "window", "server"]);
export type ErrorReportScope = z.infer<typeof errorReportScope>;

/**
 * An error the app or the website met, told to AMPM's API, which passes it to the error tracker (D-254).
 * It carries no person, props or form values, and its words are scrubbed before they leave the device.
 */
export const errorReport = z.strictObject({
  source: z.enum(["app", "site"]),
  scope: errorReportScope,
  name: z.string().min(1).max(NAME_MAX),
  message: z.string().max(MESSAGE_MAX),
  stack: z.string().max(STACK_MAX).optional(),
  /** Next's key to the server's own line for an error in a Server Component. */
  digest: z.string().max(100).optional(),
  /** The page's path alone, never its query or fragment. */
  path: z.string().max(PATH_MAX).optional(),
  platform: z.enum(["web", "ios", "android"]).optional(),
});
export type ErrorReport = z.infer<typeof errorReport>;

export const errorReportResponse = z.object({ received: z.literal(true) });
export type ErrorReportResponse = z.infer<typeof errorReportResponse>;

/** What the reporter knows besides the error. */
export type ErrorReportContext = Pick<ErrorReport, "source" | "scope" | "path" | "platform">;

/** The path of an address or path, without its query and fragment. */
const pathOnly = (path: string): string => (path.split(/[?#]/)[0] ?? "").slice(0, PATH_MAX);

function digestOf(error: Error): string | undefined {
  return "digest" in error && typeof error.digest === "string"
    ? error.digest.slice(0, 100)
    : undefined;
}

/** The stack's lines that name a place in the code; its first lines repeat the message, unscrubbed. */
function framesOf(stack: string | undefined): string | undefined {
  const frames = (stack ?? "").split("\n").filter((line) => /:\d+:\d+\)?\s*$/.test(line));
  return frames.length === 0 ? undefined : frames.join("\n").slice(0, STACK_MAX);
}

/**
 * The report of a thrown value: an Error's name, scrubbed message and stack; anything else by its type
 * only, since a thrown object can hold a person's data.
 *
 * @example
 * errorReportOf(new TypeError("x is undefined"), { source: "app", scope: "screen", path: "/hotels" });
 */
export function errorReportOf(error: unknown, context: ErrorReportContext): ErrorReport {
  const { source, scope, path, platform } = context;
  const where = {
    source,
    scope,
    ...(path === undefined ? {} : { path: pathOnly(path) }),
    ...(platform === undefined ? {} : { platform }),
  };
  if (!(error instanceof Error)) {
    return { ...where, name: `Thrown ${typeof error}`, message: "Not an Error" };
  }
  const digest = digestOf(error);
  const stack = framesOf(error.stack);
  return {
    ...where,
    name: error.name.slice(0, NAME_MAX) || "Error",
    message: scrubText(error.message).slice(0, MESSAGE_MAX),
    ...(stack === undefined ? {} : { stack }),
    ...(digest === undefined ? {} : { digest }),
  };
}
