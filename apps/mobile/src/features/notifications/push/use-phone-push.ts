import { useQuery, useQueryClient } from "@tanstack/react-query";

import { useMe, usePushDevice } from "@ampm/api-client";
import type { PrincipalType } from "@ampm/core";

import { PUSH_PHONE } from "@/lib/push/push-phone";
import { useIsSignedIn } from "@/lib/session";

import { pushStatus, shouldOfferPush, type PhoneAnswer, type PushStatus } from "./push-status";

/** The phone's own answers, beside the API's: they live on the device, so they are read even offline. */
const phoneKey = (userId: string | null) => ["push-phone", userId] as const;

export interface PhonePush {
  readonly status: PushStatus;
  /** Whether to show the card that explains notifications and offers them. */
  readonly isOffered: boolean;
  /** Allowed by the phone and wanted by the person: register it at each start of the app. */
  readonly isWanted: boolean;
  readonly userId: string | null;
  readonly audience: PrincipalType | null;
  /** Reads the phone again, after a choice or a visit to its settings. */
  readonly refresh: () => Promise<void>;
}

/**
 * Push notifications on this phone for whoever is signed in (D-246): what the phone allows, what the
 * person chose here and whether AMPM has it registered. Unavailable on the web, signed out, and while
 * AMPM's pushes are off.
 *
 *   const { status, isOffered } = usePhonePush();
 */
export function usePhonePush(): PhonePush {
  const queryClient = useQueryClient();
  const canAsk = useIsSignedIn() && PUSH_PHONE.isSupported;
  const me = useMe({ enabled: canAsk });
  const device = usePushDevice({ enabled: canAsk });
  const userId = canAsk ? (me.data?.principal.userId ?? null) : null;
  const isAvailable = canAsk && device.data?.available === true && userId !== null;
  const phone = useQuery<PhoneAnswer>({
    queryKey: phoneKey(userId),
    queryFn: async () => ({
      permission: await PUSH_PHONE.permission(),
      choice: userId ? await PUSH_PHONE.readChoice(userId) : null,
    }),
    enabled: isAvailable,
    networkMode: "always",
  });
  const answer = isAvailable ? (phone.data ?? null) : null;
  return {
    status: pushStatus(answer, device.data?.registered === true),
    isOffered: shouldOfferPush(answer),
    isWanted: answer?.permission === "granted" && answer.choice === "on",
    userId,
    audience: me.data?.principal.type ?? null,
    refresh: () => queryClient.invalidateQueries({ queryKey: phoneKey(userId) }),
  };
}
