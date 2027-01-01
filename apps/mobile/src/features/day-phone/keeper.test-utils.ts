import type { KeptDay, PhoneStanding } from "@ampm/api-client";

/* Test helper: a phone's keeper that knows only how its list stands. */

export function keeperOf(first: PhoneStanding | null) {
  let now = first;
  const seen = jest.fn(async (ids: readonly string[]) => {
    now = now && { ...now, notTaken: now.notTaken.filter((each) => !ids.includes(each.id)) };
  });
  const kept: KeptDay = {
    ...{ open: async () => null, put: async () => null, waiting: async () => null },
    ...{
      decided: async () => undefined,
      signedOut: () => undefined,
      subscribe: () => () => undefined,
    },
    ...{ standing: async () => now, seen, unsent: async () => now?.waiting.length ?? 0 },
    photos: { put: async () => null, next: async () => null, decided: async () => undefined },
  };
  return { kept, seen };
}
