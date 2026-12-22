import { errors, type AppError } from "@ampm/core";
import {
  InfiniteQueryObserver,
  MutationObserver,
  onlineManager,
  QueryObserver,
} from "@tanstack/react-query";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { createQueryClient } from "./provider";

/* What a page shows while AMPM gives no answer: words for a page with nothing to show, and the page as it
   was for one already open. The browser's own word for it is TanStack's onlineManager. */

/** A read whose answers the test decides, and the observer a page reads it through. */
function readWith(read: () => Promise<string>) {
  const client = createQueryClient();
  client.mount();
  const queryFn = vi.fn(read);
  const page = new QueryObserver(client, { queryKey: ["hotels"], queryFn });
  const leave = page.subscribe(() => undefined);
  const close = () => {
    leave();
    client.unmount();
    client.clear();
  };
  return { client, page, queryFn, close };
}

const failWith = (error: AppError) => () => Promise.reject<string>(error);
const settle = () => vi.advanceTimersByTimeAsync(0);
/** Past both retries, one second and then two. */
const giveUp = () => vi.advanceTimersByTimeAsync(4_000);

describe("a page while AMPM gives no answer", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => {
    onlineManager.setOnline(true);
    vi.useRealTimers();
  });

  it("says so at once when it has nothing to show, and opens by itself once there is a signal", async () => {
    onlineManager.setOnline(false);
    const { page, queryFn, close } = readWith(failWith(errors.network()));
    await settle();
    expect(page.getCurrentResult()).toMatchObject({
      isError: true,
      fetchStatus: "idle",
      error: { code: "network_error" },
    });
    expect(queryFn).toHaveBeenCalledOnce();
    queryFn.mockResolvedValue("The Lake Pavilion");
    onlineManager.setOnline(true);
    await settle();
    expect(page.getCurrentResult()).toMatchObject({ isSuccess: true, data: "The Lake Pavilion" });
    close();
  });

  it.each([
    ["the signal goes", errors.network()],
    ["AMPM fails", errors.internal()],
    ["AMPM asks it to wait", errors.rateLimited("Too many", 30)],
  ])("stays as it was when %s while it reads again", async (_, error) => {
    const { client, page, queryFn, close } = readWith(() => Promise.resolve("The Lake Pavilion"));
    await settle();
    queryFn.mockRejectedValue(error);
    void client.invalidateQueries();
    await giveUp();
    expect(page.getCurrentResult()).toMatchObject({
      isError: false,
      isSuccess: true,
      error: null,
      data: "The Lake Pavilion",
      // Still old, so the next visit asks again.
      isStale: true,
    });
    close();
  });

  it.each([
    ["signs the person out", errors.unauthenticated()],
    ["no longer lets them see it", errors.forbidden()],
    ["no longer has it", errors.notFound()],
  ])("gives way when AMPM %s", async (_, error) => {
    const { client, page, queryFn, close } = readWith(() => Promise.resolve("The Lake Pavilion"));
    await settle();
    queryFn.mockRejectedValue(error);
    void client.invalidateQueries();
    await giveUp();
    expect(page.getCurrentResult()).toMatchObject({ isError: true, error: { code: error.code } });
    close();
  });

  it("leaves a Load more that failed for the list to say", async () => {
    const client = createQueryClient();
    const queryFn = vi.fn(({ pageParam }: { readonly pageParam: number }) =>
      pageParam === 0 ? Promise.resolve("first") : Promise.reject<string>(errors.internal()),
    );
    const list = new InfiniteQueryObserver(client, {
      queryKey: ["leads"],
      queryFn,
      initialPageParam: 0,
      getNextPageParam: (_last: string, pages: readonly string[]) => pages.length,
    });
    const leave = list.subscribe(() => undefined);
    await settle();
    void list.fetchNextPage();
    await giveUp();
    expect(list.getCurrentResult()).toMatchObject({
      isFetchNextPageError: true,
      data: { pages: ["first"] },
    });
    leave();
    client.clear();
  });

  it("fails a send at once, and never sends it later by itself", async () => {
    onlineManager.setOnline(false);
    const client = createQueryClient();
    client.mount();
    const accept = vi.fn(() => Promise.reject<string>(errors.network()));
    const send = new MutationObserver(client, { mutationFn: accept });
    const failed = vi.fn();
    void send.mutate(undefined).catch(failed);
    await settle();
    expect(failed).toHaveBeenCalledWith(expect.objectContaining({ code: "network_error" }));
    onlineManager.setOnline(true);
    await giveUp();
    expect(accept).toHaveBeenCalledOnce();
    client.unmount();
  });
});
