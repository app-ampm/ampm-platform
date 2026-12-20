import { useEffect } from "react";

import { useRegisterPushDevice } from "@ampm/api-client";

import { PUSH_PHONE } from "@/lib/push/push-phone";

import { usePhonePush } from "./use-phone-push";

/**
 * Registers the phone again at each start and each sign-in, for a person who turned notifications on
 * here (D-246): Expo can give the phone a new token, and signing out makes AMPM forget it. Never asks
 * anything, and a failure waits for the next start. Draws nothing.
 *
 *   <PushRegistration />
 */
export function PushRegistration() {
  const { isWanted, userId } = usePhonePush();
  const { mutate: register } = useRegisterPushDevice();
  useEffect(() => {
    if (!isWanted || !userId) return undefined;
    let isStale = false;
    PUSH_PHONE.registration().then(
      (phone) => {
        // Signed out while Expo was answering: asking for the token switched the phone's pushes back on.
        if (isStale) void PUSH_PHONE.forget();
        else register(phone);
      },
      () => undefined,
    );
    return () => {
      isStale = true;
    };
  }, [isWanted, userId, register]);
  return null;
}
