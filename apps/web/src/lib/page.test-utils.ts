import { act } from "react";
import { vi } from "vitest";

/*
 * What a page's test needs round it in a real DOM: an API that answers what the test says and keeps what it was asked,
 * and typing as a person does. Imported by tests only.
 */

/** A refusal as the API sends it. */
export interface Refusal {
  readonly status: number;
  readonly code: string;
  readonly message: string;
  readonly details?: readonly { readonly path: string; readonly message: string }[];
  readonly retryAfter?: number;
}
export const refusal = (from: Refusal) => ({ refused: from });
type Answer = object | ReturnType<typeof refusal> | "offline";

/** One call the page made. */
export interface Call {
  readonly path: string;
  readonly body: unknown;
  readonly bearer: string | null;
}

const isRefusal = (answer: object): answer is ReturnType<typeof refusal> => "refused" in answer;

function responseOf(answer: object): Response {
  if (!isRefusal(answer)) return Response.json({ data: answer });
  const { status, retryAfter, ...error } = answer.refused;
  const headers = new Headers();
  if (retryAfter !== undefined) headers.set("retry-after", String(retryAfter));
  return Response.json({ error }, { status, headers });
}

/** What the stand-in answers and has been asked; read at each call, since a page keeps the `fetch` it began with. */
let api: { answers: Readonly<Record<string, Answer>>; calls: Call[] } = { answers: {}, calls: [] };

async function respond(input: RequestInfo | URL, init?: RequestInit): Promise<Response> {
  const { pathname: path } = new URL(input instanceof Request ? input.url : input);
  const body: unknown = typeof init?.body === "string" ? JSON.parse(init.body) : null;
  api.calls.push({ path, body, bearer: new Headers(init?.headers).get("authorization") });
  const answer = api.answers[path];
  if (answer === undefined) throw new Error(`No answer for ${path}`);
  if (answer === "offline") throw new TypeError("Failed to fetch");
  return responseOf(answer);
}

/**
 * Stands in for the API: each route answers what it is given, and every call is kept.
 *
 *   const calls = answering({ "/rsvp/open": OPEN, "/rsvp/start": FOUND });
 */
export function answering(answers: Readonly<Record<string, Answer>>): Call[] {
  api = { answers, calls: [] };
  vi.stubGlobal("fetch", respond);
  return api.calls;
}

/** Lets the calls a page made answer, and the page draw what they said. */
export async function settle(): Promise<void> {
  for (let turn = 0; turn < 6; turn += 1)
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
}

/** Types into a field as a person does: the input event React listens for. */
export async function typeInto(element: HTMLElement, text: string): Promise<void> {
  await act(async () => {
    Object.getOwnPropertyDescriptor(Object.getPrototypeOf(element), "value")?.set?.call(
      element,
      text,
    );
    element.dispatchEvent(new Event("input", { bubbles: true }));
  });
}
