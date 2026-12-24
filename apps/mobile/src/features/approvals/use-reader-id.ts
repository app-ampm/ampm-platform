import { useMe } from "@ampm/api-client";

/** Whoever is signed in, to tell their own answer from the others'; empty until `/me` answers. */
export const useReaderId = (): string => useMe().data?.principal.userId ?? "";
