import { useEffect } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useRouter } from "expo-router";

import { useMe } from "@ampm/api-client";

import { clearTappedPush, useTappedPush } from "@/lib/push/push-phone";

import { pushHref } from "./push-href";

/**
 * Opens what a tapped push is about (D-246), from a closed app too, once it is known who is signed in.
 * Everything on screen is read again, since the push says something changed.
 */
export function useOpenTappedPush(): void {
  const tapped = useTappedPush();
  const router = useRouter();
  const queryClient = useQueryClient();
  const principalType = useMe().data?.principal.type ?? null;
  useEffect(() => {
    if (tapped === null || principalType === null) return;
    clearTappedPush();
    const href = pushHref(tapped, principalType);
    void queryClient.invalidateQueries();
    if (href) router.push(href);
  }, [tapped, principalType, queryClient, router]);
}
