/** One frame as the Sentry event format names it. */
export interface StackFrame {
  readonly function: string;
  readonly filename: string;
  readonly lineno: number;
  readonly colno: number;
  /** AMPM's own code rather than a library's or Node's. */
  readonly in_app: boolean;
}

const MAX_FRAMES = 50;

/** V8 (Node, Chrome): `at fn (file:1:2)` or `at file:1:2`. */
const V8_FRAME = /^\s*at (?:async )?(?:(.+?) \()?(.+?):(\d+):(\d+)\)?\s*$/;
/** Safari and Firefox: `fn@file:1:2`. */
const AT_SIGN_FRAME = /^\s*(.*?)@(.+?):(\d+):(\d+)\s*$/;

const isOwnCode = (filename: string): boolean =>
  !filename.startsWith("node:") && !filename.includes("node_modules");

/** A file without what follows `?` or `#` in its address. */
const plainFile = (filename: string): string => filename.split(/[?#]/)[0] ?? filename;

function frameOf(line: string): StackFrame | undefined {
  const [, fn, file, lineno, colno] = V8_FRAME.exec(line) ?? AT_SIGN_FRAME.exec(line) ?? [];
  if (!file || !lineno || !colno) return undefined;
  const filename = plainFile(file);
  return {
    function: fn || "?",
    filename,
    lineno: Number(lineno),
    colno: Number(colno),
    in_app: isOwnCode(filename),
  };
}

/**
 * An Error's `stack` as frames, the oldest call first as Sentry's format wants them. Only lines that name
 * a place in the code are read, so the message the stack starts with, which may hold data, is left out.
 *
 * @example
 * stackFrames("Error: x\n    at run (/repo/a.js:1:2)"); // [{ function: "run", filename: "/repo/a.js", … }]
 */
export function stackFrames(stack: string | undefined): StackFrame[] {
  return (stack ?? "")
    .split("\n")
    .flatMap((line) => frameOf(line) ?? [])
    .slice(0, MAX_FRAMES)
    .reverse();
}
