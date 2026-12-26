import { useEffect, useRef } from "react";
import { AppState } from "react-native";

import { useApiClient, useIsOnline } from "@ampm/api-client";
import type { MeResponse } from "@ampm/core";

import type { DayKeeper } from "@/lib/day-store/day-keeper";

import { pullWeddings } from "./pull-weddings";

const MINUTE_MS = 60_000;
/** While the app is open. */
export const PULL_EVERY_MS = 15 * MINUTE_MS;
/** Somebody who looks at their phone every minute doesn't have everything read every minute. */
export const PULL_GAP_MS = 5 * MINUTE_MS;

/** Has what is over by now let go of, signal or not, while the app stays open. */
function useDayEnds(keeper: DayKeeper): void {
  useEffect(() => {
    const look = (): void => void keeper.look();
    const timer = setInterval(look, PULL_EVERY_MS);
    const looked = AppState.addEventListener("change", (state) => state === "active" && look());
    return () => {
      clearInterval(timer);
      looked.remove();
    };
  }, [keeper]);
}

/**
 * Keeps what the phone holds of its owner's weddings close to what AMPM has: as they come in, each time the signal is
 * back, when they look at the app again, and now and then while it stays open.
 */
export function useDayPull(keeper: DayKeeper, me: MeResponse): void {
  const api = useApiClient();
  const isOnline = useIsOnline();
  const who = useRef(me);
  useDayEnds(keeper);
  useEffect(() => {
    who.current = me;
  }, [me]);

  const { userId } = me.principal;
  useEffect(() => {
    if (!isOnline) return;
    const ends = new AbortController();
    let last = 0;
    const pull = (): void => {
      if (AppState.currentState === "background" || Date.now() - last < PULL_GAP_MS) return;
      last = Date.now();
      void pullWeddings({
        ...{ api, keeper, me: who.current },
        ...{ signal: ends.signal, now: new Date() },
      });
    };
    pull();
    const timer = setInterval(pull, PULL_EVERY_MS);
    const looked = AppState.addEventListener("change", (state) => state === "active" && pull());
    return () => {
      ends.abort();
      clearInterval(timer);
      looked.remove();
    };
  }, [api, keeper, isOnline, userId]);
}
