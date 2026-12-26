import { QueryClient } from "@tanstack/react-query";
import { useState, type ReactElement, type ReactNode } from "react";

import { ApiProvider, phoneOf, type KeptDay } from "@ampm/api-client";
import type { ErrorDetail } from "@ampm/core";

import { act, renderWithProviders, waitFor } from "./render";

/*
 * The API side of the screen tests, shared by every feature: the QueryClient, the render under an
 * `ApiProvider`, responses in the API's envelope and the fetch that answers by path. Each feature keeps
 * its own fixtures and the routes it answers; test-only, never bundled.
 */

/** The base URL the screens under test call, and the fake fetches answer for. */
export const TEST_API_BASE = "http://api.test";

export interface TestQueryClientOptions {
  /** Infinity for a test that seeds the cache and must not refetch it (the navigation's /me). */
  readonly staleTime?: number | undefined;
}

/**
 * A QueryClient for one test: no retries, so error states settle at once; without a connection it asks all
 * the same and again once there is one, as the app's own does (`createQueryClient`); gcTime Infinity for queries and mutations alike, so React
 * Query schedules no cache-GC timer (five minutes by default) that would keep Jest's event loop alive
 * after the run.
 */
export function createTestQueryClient({ staleTime }: TestQueryClientOptions = {}): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: {
        retry: false,
        networkMode: "always",
        refetchOnReconnect: true,
        gcTime: Infinity,
        ...(staleTime === undefined ? {} : { staleTime }),
      },
      mutations: { networkMode: "always", gcTime: Infinity },
    },
  });
}

export interface RenderWithApiOptions {
  /** A client the test made (to seed or watch the cache); a fresh test client otherwise. */
  readonly queryClient?: QueryClient | undefined;
  /** What a phone keeps of its owner's weddings; none otherwise, as in a browser. */
  readonly kept?: KeptDay | undefined;
}

/**
 * Renders a screen under the app's providers and an `ApiProvider` that answers through `fetchImpl`,
 * and returns the QueryClient for a test that inspects the cache.
 *
 *   await renderWithApi(<HotelsScreen />, fakeApi(handler).fetch);
 */
export async function renderWithApi(
  ui: ReactElement,
  fetchImpl: typeof fetch,
  { queryClient = createTestQueryClient(), kept }: RenderWithApiOptions = {},
): Promise<QueryClient> {
  await renderWithProviders(
    <ApiProvider
      baseUrl={TEST_API_BASE}
      fetch={fetchImpl}
      queryClient={queryClient}
      phone={kept && phoneOf(kept)}
    >
      {ui}
    </ApiProvider>,
  );
  return queryClient;
}

/**
 * Waits until every answer asked for has come, for a test about what is not there: a page that reads several things
 * shows the first of them before it knows the rest.
 *
 *   await everyAnswer(await renderWithApi(<TravelScreen />, api.fetch));
 */
export async function everyAnswer(queryClient: QueryClient): Promise<void> {
  do {
    await waitFor(() => expect(queryClient.isFetching()).toBe(0));
    // An answer reaches the page a moment after the cache has it, and can make the page ask for more.
    await act(() => new Promise<void>((done) => setTimeout(done, 0)));
  } while (queryClient.isFetching() > 0);
}

/** An API that never answers, for a test about what stands round the pages and reads who is signed in. */
export function SilentApi({ children }: { readonly children: ReactNode }) {
  const [queryClient] = useState(() => createTestQueryClient());
  return (
    <ApiProvider baseUrl={TEST_API_BASE} fetch={pendingFetch} queryClient={queryClient}>
      {children}
    </ApiProvider>
  );
}

/** A JSON response from the fake API. */
export function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status });
}

/** A success in the API's envelope: `{ data }`. */
export function ok(data: unknown): Response {
  return jsonResponse({ data });
}

/** A failure in the API's envelope, its code doubling as the message, with what is wrong with each field. */
export function failure(
  code: string,
  status: number,
  message = code,
  details?: readonly ErrorDetail[],
): Response {
  return jsonResponse({ error: { code, message, details } }, status);
}

/** A fetch that never answers: the screen stays loading. */
export const pendingFetch: typeof fetch = () => new Promise<Response>(() => {});

/** A fetch that cannot reach the API: the screen goes offline. */
export const offlineFetch: typeof fetch = () => Promise.reject(new Error("no network"));

export type FetchFn = typeof fetch;

/** One path's answer; it gets the request's `init`, so a route can branch on the method. */
export type Route = (init: RequestInit | undefined) => Response;

/**
 * A fetch that answers by path (no base, no query), passing `init` so a route can branch on the
 * method; every other path is a 404, as for a stranger.
 *
 *   routedFetch({ "/me": () => ok(me) });
 */
export function routedFetch(routes: Readonly<Record<string, Route>>): FetchFn {
  return (input, init) => {
    const path = String(input).replace(TEST_API_BASE, "").split("?")[0] ?? "";
    const route = routes[path];
    return Promise.resolve(route ? route(init) : failure("not_found", 404));
  };
}
