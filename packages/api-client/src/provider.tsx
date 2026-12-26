import {
  notifyManager,
  onlineManager,
  QueryCache,
  QueryClient,
  QueryClientProvider,
  type Query,
} from "@tanstack/react-query";
import { createContext, useContext, useEffect, useMemo, type ReactNode } from "react";
import { isAppError } from "@ampm/core";

import { createApiClient, type ApiClient, type ApiClientOptions } from "./client";
import { createConnectionWatch } from "./connection";
import { withKeptAnswers, type KeptAnswers } from "./kept-answers";
import { createKeptRefresh } from "./kept-refresh";
import { isUnanswered } from "./unanswered";

const ApiContext = createContext<ApiClient | null>(null);

/** Where the API is and how to sign in to it, for what is not a fetch (the chat socket, D-221). */
export interface ApiConnection {
  readonly baseUrl: string;
  readonly getAccessToken: ApiClientOptions["getAccessToken"];
}

const ConnectionContext = createContext<ApiConnection | null>(null);

/** How a client made by {@link createQueryClient} retries. */
export interface QueryClientOptions {
  /**
   * Whether a query refused with 429 is tried again (default true). A page that counts the refusal's
   * Retry-After down itself (the hotel form) sets false, so no retry spends the window before it ends.
   */
  readonly retryRateLimited?: boolean;
  /**
   * An app that keeps answers for when there is no signal (D-412) holds what was read for as long as it runs, so that a
   * whole list seen this morning isn't replaced by the part of it that is kept.
   */
  readonly holdsAnswers?: boolean;
}

const A_DAY_MS = 24 * 60 * 60_000;

const NEVER_RETRIED = ["unauthenticated", "forbidden", "not_found", "validation_failed"];

/**
 * A page already open stays as it was when reading it again gets no answer: its query keeps the data and
 * reads as loaded, old still, so the next visit asks again. A refusal (signed out, no longer allowed,
 * gone) does take the page's place, and a "Load more" that failed is the list's own to say.
 */
function keepWhatWasRead(error: Error, query: Query<unknown, unknown>): void {
  const isLoadingMore = query.state.fetchMeta?.fetchMore !== undefined;
  if (query.state.data === undefined || !isUnanswered(error) || isLoadingMore) return;
  query.setState({ status: "success", error: null });
}

/**
 * Server state lives in TanStack Query (code.md); one client per app with sensible retries: a network or
 * server failure twice, never a denial or a validation failure.
 *
 * Without a connection it asks all the same, once: a page with nothing to show then says there is no
 * signal, where TanStack's own way would leave it loading for ever, and a press that cannot be sent says
 * so, where TanStack would send it by itself later. The pages on screen read again once it is back.
 *
 * @example
 * const queryClient = createQueryClient({ retryRateLimited: false });
 */
export function createQueryClient(options: QueryClientOptions = {}): QueryClient {
  const isRetried = (error: Error): boolean => {
    if (!isAppError(error)) return true;
    if (error.code === "rate_limited") return options.retryRateLimited ?? true;
    return !NEVER_RETRIED.includes(error.code);
  };
  // A press sends, and the button must be busy before the next press can land: TanStack tells the screen
  // in a timer, which a fast double press beats, so tell it in the same turn instead (D-268).
  notifyManager.setScheduler(queueMicrotask);
  return new QueryClient({
    queryCache: new QueryCache({ onError: keepWhatWasRead }),
    defaultOptions: {
      queries: {
        staleTime: 30_000,
        ...(options.holdsAnswers ? { gcTime: A_DAY_MS } : {}),
        networkMode: "always",
        // TanStack leaves this off under "always".
        refetchOnReconnect: true,
        retry: (count, error) => isRetried(error) && count < 2 && onlineManager.isOnline(),
      },
      mutations: { networkMode: "always" },
    },
  });
}

export interface ApiProviderProps extends Omit<ApiClientOptions, "onAnswered"> {
  readonly children: ReactNode;
  readonly queryClient?: QueryClient | undefined;
  /** What a phone keeps for when there is no signal (D-412); a browser keeps nothing. */
  readonly kept?: KeptAnswers | null | undefined;
}

/** The connection watch of one app: it asks the API's health check, which is open to everyone. */
function useConnectionWatch(baseUrl: string, fetchImpl: typeof fetch | undefined) {
  const watch = useMemo(() => {
    const ask = fetchImpl ?? fetch;
    const url = `${baseUrl.replace(/\/+$/, "")}/health`;
    return createConnectionWatch(() => ask(url, { cache: "no-store" }));
  }, [baseUrl, fetchImpl]);
  useEffect(() => watch.stop, [watch]);
  return watch;
}

export function ApiProvider({ children, queryClient, kept, ...options }: ApiProviderProps) {
  const { baseUrl, getAccessToken, fetch: fetchImpl, deviceIds } = options;
  const { heard } = useConnectionWatch(baseUrl, fetchImpl);
  const queries = useMemo(
    () => queryClient ?? createQueryClient({ holdsAnswers: Boolean(kept) }),
    [queryClient, kept],
  );
  const client = useMemo(() => {
    const asked = { baseUrl, getAccessToken, fetch: fetchImpl, deviceIds };
    if (!kept) return createApiClient({ ...asked, onAnswered: heard });
    const { onOld, onReached } = createKeptRefresh(() => void queries.invalidateQueries());
    const onAnswered = (isAnswered: boolean): void => {
      heard(isAnswered);
      if (isAnswered) onReached();
    };
    return withKeptAnswers(createApiClient({ ...asked, onAnswered }), kept, { onOld });
  }, [baseUrl, getAccessToken, fetchImpl, deviceIds, heard, kept, queries]);
  const connection = useMemo(() => ({ baseUrl, getAccessToken }), [baseUrl, getAccessToken]);
  return (
    <ApiContext.Provider value={client}>
      <ConnectionContext.Provider value={connection}>
        <QueryClientProvider client={queries}>{children}</QueryClientProvider>
      </ConnectionContext.Provider>
    </ApiContext.Provider>
  );
}

export function useApiClient(): ApiClient {
  const client = useContext(ApiContext);
  if (!client) throw new Error("useApiClient() needs an <ApiProvider> above it");
  return client;
}

/** The API's address and token source, the same for as long as the provider's props are. */
export function useApiConnection(): ApiConnection {
  const connection = useContext(ConnectionContext);
  if (!connection) throw new Error("useApiConnection() needs an <ApiProvider> above it");
  return connection;
}
