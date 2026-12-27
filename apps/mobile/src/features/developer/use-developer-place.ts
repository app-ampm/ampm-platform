import { useLocalSearchParams, useRouter } from "expo-router";

import { SYSTEMS, type System } from "./systems";

export type DeveloperTab = "updates" | "keys";

export interface DeveloperPlace {
  readonly tab: DeveloperTab;
  /** The system somebody opened; null while nobody has. */
  readonly system: System | null;
  readonly openTab: (tab: string) => void;
  /** Null goes back to all of them. */
  readonly openSystem: (system: System | null) => void;
}

/**
 * Which tab and which system are open. Both are in the address, so that a reload keeps them and a link leads there.
 *
 *   const { system, openSystem } = useDeveloperPlace();
 */
export function useDeveloperPlace(): DeveloperPlace {
  const router = useRouter();
  const { tab, system } = useLocalSearchParams<{ tab?: string; system?: string }>();
  return {
    tab: tab === "keys" ? "keys" : "updates",
    system: SYSTEMS.find((one) => one === system) ?? null,
    openTab: (next) =>
      router.setParams({ tab: next === "keys" ? next : undefined, system: undefined }),
    openSystem: (next) => router.setParams({ system: next ?? undefined }),
  };
}
