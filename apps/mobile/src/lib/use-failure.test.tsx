import { act, renderHook } from "../test/render";
import { useFailure, type FailingRead } from "./use-failure";

const FAILED = new Error("no network");

it("keeps why a read failed while it is asked again, until there is an answer", async () => {
  const { result, rerender } = await renderHook((read: FailingRead) => useFailure(read), {
    initialProps: { hasAnswer: false, error: null },
  });
  expect(result.current).toBeNull();
  const now = async (read: FailingRead) => {
    await act(async () => rerender(read));
    return result.current;
  };
  expect(await now({ hasAnswer: false, error: FAILED })).toBe(FAILED);
  expect(await now({ hasAnswer: false, error: null })).toBe(FAILED);
  expect(await now({ hasAnswer: true, error: null })).toBeNull();
  // Read once: what it had stays on the page when a later try fails.
  expect(await now({ hasAnswer: true, error: FAILED })).toBeNull();
  expect(await now({ hasAnswer: false, error: null })).toBeNull();
});
