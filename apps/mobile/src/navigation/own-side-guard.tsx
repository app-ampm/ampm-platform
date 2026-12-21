import { useRouter } from "expo-router";
import { useEffect } from "react";

import { useMe } from "@ampm/api-client";

import { homeInstead } from "./chrome-audience";

/**
 * Takes a person off a page that is not theirs to their own home (`homeInstead`), once `/me` says who
 * they are: a client on the team's pages, staff on the portal's, a demo on a page only an account has.
 * A convenience only: the server refuses those pages' data either way, and without this each one ended
 * in an error. It reads `/me` where the page has already asked for it and never asks itself.
 *
 *   {hasSession ? <OwnSideGuard pathname={pathname} /> : null}
 */
export function OwnSideGuard({ pathname }: { readonly pathname: string }) {
  const router = useRouter();
  const type = useMe({ enabled: false }).data?.principal.type;
  const target = type ? homeInstead(pathname, type) : null;
  useEffect(() => {
    if (target) router.replace(target);
  }, [router, target]);
  return null;
}
