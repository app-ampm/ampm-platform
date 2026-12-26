import { expect, it, vi } from "vitest";

import { createKeptRefresh, REFRESH_GAP_MS } from "./kept-refresh";

it("reads the pages again once after they showed something old, and not for ever (D-412)", () => {
  let at = 0;
  const refresh = vi.fn();
  const kept = createKeptRefresh(refresh, () => at);
  kept.onReached();
  expect(refresh).not.toHaveBeenCalled();
  kept.onOld();
  kept.onReached();
  kept.onReached();
  expect(refresh).toHaveBeenCalledTimes(1);
  kept.onOld();
  at += REFRESH_GAP_MS - 1;
  kept.onReached();
  expect(refresh).toHaveBeenCalledTimes(1);
  at += 1;
  kept.onReached();
  expect(refresh).toHaveBeenCalledTimes(2);
});
