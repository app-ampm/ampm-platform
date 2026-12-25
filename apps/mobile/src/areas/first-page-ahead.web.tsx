import { useQueryClient } from "@tanstack/react-query";
import { usePathname } from "expo-router";
import { useEffect, useRef } from "react";

import { meQueryOptions, useApiClient, useMe } from "@ampm/api-client";

import { useIsSignedIn } from "@/lib/session";
import { audienceOf, type Audience } from "@/navigation/routes";

import { sectionAt } from "./address-sections";
import { keepLastSide, readLastSide } from "./last-side";
import { preloadRest, preloadSection, preloadSide } from "./preload-side";

/** How long the first page has the line to itself, for its own data and pictures, before the rest is fetched. */
const HEAD_START_MS = 2000;

/** The page's own section where the address tells; at the app's front door, the home of whoever was here last. */
function preloadFor(pathname: string): void {
  const ahead = sectionAt(pathname);
  if (ahead) return preloadSection(ahead);
  const side = readLastSide();
  if (side) preloadSide(side);
}

/** Once the first page is up: the rest of the person's side, so no page after it has to be waited for. */
function useRestBehind(side: Audience | undefined): void {
  useEffect(() => {
    if (!side) return;
    keepLastSide(side);
    preloadSide(side);
    const timer = setTimeout(() => preloadRest(side), HEAD_START_MS);
    return () => clearTimeout(timer);
  }, [side]);
}

/**
 * Asks for what the first page needs all at once (D-351): who is signed in, the menus and the page's section, which
 * otherwise wait for each other, and for the answer about the privacy notice. Draws nothing.
 *
 *   <FirstPageAhead />
 */
export function FirstPageAhead() {
  const hasSession = useIsSignedIn();
  const pathname = usePathname();
  const opened = useRef(pathname);
  const queryClient = useQueryClient();
  const client = useApiClient();
  const me = useMe({ enabled: false });
  useEffect(() => {
    // On sign-in a token still held has been refused already, and would only be refused again.
    if (!hasSession || opened.current === "/sign-in") return;
    preloadFor(opened.current);
    void queryClient.prefetchQuery(meQueryOptions(client));
  }, [hasSession, queryClient, client]);
  useRestBehind(hasSession && me.data ? audienceOf(me.data.principal.type) : undefined);
  return null;
}
