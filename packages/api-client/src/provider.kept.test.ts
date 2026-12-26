import { errors } from "@ampm/core";
import { QueryObserver } from "@tanstack/react-query";
import { describe, expect, it, vi } from "vitest";

import { createQueryClient } from "./provider";

/* D-412: a phone holds what was read all day, so what a reader is refused must go from there as well. */

async function readTwice(holdsAnswers: boolean, error: Error) {
  const client = createQueryClient({ holdsAnswers });
  const queryFn = vi.fn(() => Promise.resolve("The run of show"));
  const page = new QueryObserver(client, { queryKey: ["day"], queryFn, retry: false });
  const leave = page.subscribe(() => undefined);
  await vi.waitFor(() => expect(page.getCurrentResult().data).toBeDefined());
  queryFn.mockRejectedValue(error);
  await client.invalidateQueries();
  const { data, isError } = page.getCurrentResult();
  leave();
  client.clear();
  return { data, isError };
}

describe("what a phone holds of a page", () => {
  it.each([errors.unauthenticated(), errors.forbidden(), errors.notFound()])(
    "goes when it is refused: $code",
    async (error) => {
      expect(await readTwice(true, error)).toEqual({ data: undefined, isError: true });
    },
  );

  it("stays when AMPM only gave no answer, and in a browser its page says what became of it", async () => {
    const read = "The run of show";
    expect(await readTwice(true, errors.network())).toEqual({ data: read, isError: false });
    expect(await readTwice(false, errors.forbidden())).toEqual({ data: read, isError: true });
  });
});
