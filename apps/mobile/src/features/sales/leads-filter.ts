import { useRouter } from "expo-router";

type Param = string | string[] | undefined;

/**
 * Whether the address asks for only the leads still at New (`/leads?status=new`, the dashboard's leads
 * card, D-233). The route reads the param; the screen takes the answer as a prop.
 *
 *   parseOnlyNew(useLocalSearchParams<{ status?: string }>().status);
 */
export function parseOnlyNew(status: Param): boolean {
  return (Array.isArray(status) ? status[0] : status) === "new";
}

/** Turns the New filter on or off in the address, so Back and a refresh keep it. */
export function useSetOnlyNew(): (on: boolean) => void {
  const router = useRouter();
  return (on) => router.setParams({ status: on ? "new" : undefined });
}
