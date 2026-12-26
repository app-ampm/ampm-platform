/*
 * What the load tests share: asking the API as somebody from a network of their own, and saying how long the answers
 * took.
 */

export interface Answer {
  /** The address without the ids in it. */
  readonly route: string;
  readonly status: number;
  readonly ms: number;
  readonly body: unknown;
}

/** Who asks: their sign-in, and a network of their own, or the limit on one network would stop them all. */
export interface Caller {
  readonly token: string;
  readonly address: string;
}

export interface Question {
  readonly path: string;
  /** Sent as it is, by POST; without one it is read. */
  readonly body?: object;
  /** For what is changed in place. */
  readonly method?: "PUT";
}

const apiUrl = (process.env["API_URL"] ?? "http://localhost:3951").replace(/\/+$/, "");

/** Asks the API once. Its address goes along as a proxy would say it, so the API needs TRUST_PROXY=1. */
export async function ask(
  { path, body, method }: Question,
  { token, address }: Caller,
): Promise<Answer> {
  const from = performance.now();
  const answer = await fetch(`${apiUrl}${path}`, {
    method: method ?? (body ? "POST" : "GET"),
    headers: {
      "x-forwarded-for": address,
      ...(token && { authorization: `Bearer ${token}` }),
      ...(body && { "content-type": "application/json" }),
    },
    ...(body && { body: JSON.stringify(body) }),
  });
  const text = await answer.text();
  return {
    route: path.replaceAll(/[0-9a-f]{8}-[0-9a-f-]{27}/g, ":id"),
    status: answer.status,
    ms: performance.now() - from,
    body: text === "" ? null : JSON.parse(text),
  };
}

/** The answers in heaps, by what `nameOf` calls each. */
export function heaps(answers: readonly Answer[], nameOf: (answer: Answer) => string) {
  const found = new Map<string, Answer[]>();
  for (const answer of answers) {
    const name = nameOf(answer);
    const heap = found.get(name);
    if (heap) heap.push(answer);
    else found.set(name, [answer]);
  }
  return [...found];
}

/** The time that so many in a hundred stayed under. */
export function percentile(times: readonly number[], part: number): number {
  const sorted = [...times].sort((a, b) => a - b);
  return sorted[Math.min(sorted.length - 1, Math.ceil(sorted.length * part) - 1)] ?? 0;
}

export const timesOf = (answers: readonly Answer[]): number[] => answers.map(({ ms }) => ms);

export const inMs = (value: number): string => `${Math.round(value)} ms`.padStart(8);

/** The slowest routes first, each with how often it was asked. */
export function slowest(answers: readonly Answer[], most = 12): string[] {
  return heaps(answers, ({ route }) => route)
    .map(([route, all]) => ({ route, count: all.length, p95: percentile(timesOf(all), 0.95) }))
    .sort((a, b) => b.p95 - a.p95)
    .slice(0, most)
    .map(({ route, count, p95 }) => `${inMs(p95)}  ${String(count).padStart(5)}  ${route}`);
}

/** What was refused or failed, and how often. */
export const failures = (failed: readonly Answer[]): string[] =>
  heaps(failed, ({ status, route }) => `${status} ${route}`).map(
    ([what, all]) => `failed ${all.length} times: ${what}`,
  );

/** The database a load test writes to. It fills it with invented people, so its name must end in `_load`. */
export function loadDatabaseUrl(): string {
  const url = process.env["DATABASE_URL"] ?? "";
  if (!URL.canParse(url) || !new URL(url).pathname.endsWith("_load"))
    throw new Error("DATABASE_URL must name a database that ends in _load");
  return url;
}
