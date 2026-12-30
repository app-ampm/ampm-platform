import { errors } from "@ampm/core";
import type { ZodError, ZodType, ZodSafeParseResult } from "zod";

type Issue = ZodError["issues"][number];
type Path = readonly PropertyKey[];

/** Keys at one place of an answer that its schema doesn't know. */
interface UnknownKeys {
  readonly path: Path;
  readonly keys: readonly string[];
}

/** An unknown key can hide others: each look finds the next ones. */
const LOOKS = 5;
/** So many faults say what is wrong with an answer. */
const FAULTS_TOLD = 5;

/** The keys no schema knows, of an answer that may be one of several kinds the kind it would be without them. */
function unknownKeys(issues: readonly Issue[], at: Path = []): UnknownKeys[] {
  return issues.flatMap((issue): UnknownKeys[] => {
    const path = [...at, ...issue.path];
    if (issue.code === "unrecognized_keys") return [{ path, keys: issue.keys }];
    if (issue.code !== "invalid_union") return [];
    const kind = issue.errors.find((faults) => hasOnlyUnknownKeys(faults as readonly Issue[]));
    return kind ? unknownKeys(kind as readonly Issue[], path) : [];
  });
}

const hasOnlyUnknownKeys = (faults: readonly Issue[]): boolean =>
  faults.length > 0 &&
  faults.every(
    (fault) =>
      fault.code === "unrecognized_keys" ||
      (fault.code === "invalid_union" &&
        fault.errors.some((inner) => hasOnlyUnknownKeys(inner as readonly Issue[]))),
  );

/** A copy without the keys; what isn't touched is shared with the original. */
function without(value: unknown, { path: [step, ...rest], keys }: UnknownKeys): unknown {
  if (typeof value !== "object" || value === null) return value;
  if (step === undefined) {
    return Object.fromEntries(Object.entries(value).filter(([key]) => !keys.includes(key)));
  }
  const inner = without((value as Record<PropertyKey, unknown>)[step], { path: rest, keys });
  if (Array.isArray(value)) return value.map((item, index) => (index === step ? inner : item));
  return { ...value, [step]: inner };
}

/**
 * Reads data by its schema as an app that is older than the API: what the schema doesn't know is left out, where the
 * schemas themselves refuse it (they are strict, so that the API never says too much).
 *
 * @example
 * readLeniently(z.strictObject({ id: z.string() }), { id: "1", new: true }); // { success: true, data: { id: "1" } }
 */
export function readLeniently<T>(schema: ZodType<T>, data: unknown): ZodSafeParseResult<T> {
  let read = schema.safeParse(data);
  let left = data;
  for (let look = 0; !read.success && look < LOOKS; look += 1) {
    const unknown = unknownKeys(read.error.issues);
    if (unknown.length === 0) break;
    left = unknown.reduce(without, left);
    read = schema.safeParse(left);
  }
  return read;
}

const ID = /^(?:[0-9a-f-]{32,36}|\d+)$/i;

/** An address without what names a person or a record in it. */
const placeOf = (address: string): string =>
  (address.split(/[?#]/)[0] ?? "")
    .split("/")
    .map((part) => (ID.test(part) ? ":id" : part))
    .join("/");

const faultOf = ({ path, code }: Issue): string => {
  const place = path.map((step) =>
    typeof step === "number" || ID.test(String(step)) ? "*" : String(step),
  );
  return `${place.join(".") || "the answer"} ${code}`;
};

/** An answer of the API that this version of the app can't read. It says where and what, never a value. */
export class UnreadableAnswer extends Error {
  constructor(asked: string, { issues }: Pick<ZodError, "issues">) {
    const faults = [...new Set(issues.map(faultOf))].slice(0, FAULTS_TOLD);
    super(`${asked}: ${faults.join(", ")}`);
    this.name = "UnreadableAnswer";
  }
}

/** Told that the API is ahead of this app: with what it couldn't read, or null when the API said so itself. */
export type OnOutdated = (fault: UnreadableAnswer | null) => void;

/** What was asked, for a report. */
export interface Asked {
  readonly method: string;
  readonly path: string;
}

/**
 * The data of an answer. One this app can't read is told of, and then says that the app has to be updated.
 *
 *   return readAnswer(schema, envelope.data, { method: "GET", path }, options.onOutdated);
 */
export function readAnswer<T>(
  schema: ZodType<T>,
  data: unknown,
  { method, path }: Asked,
  onOutdated: OnOutdated | undefined,
): T {
  const read = readLeniently(schema, data);
  if (read.success) return read.data;
  onOutdated?.(new UnreadableAnswer(`${method} ${placeOf(path)}`, read.error));
  throw errors.appOutdated();
}
