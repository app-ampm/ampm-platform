import { useMutation } from "@tanstack/react-query";

import { useRegisterPushDevice, useRemovePushDevice } from "@ampm/api-client";
import { isAppError } from "@ampm/core";
import { useToast } from "@ampm/ui";

import { PUSH_PHONE } from "@/lib/push/push-phone";

import type { PhonePush } from "./use-phone-push";

const TURNED_ON = { title: "Notifications are on for this phone", tone: "success" } as const;
const REFUSED_BY_PHONE = {
  title: "Your phone is not allowing AMPM's notifications",
  tone: "info",
} as const;

/** A refusal in the API's words when it gives a reason, otherwise what to try. */
function failureLine(failure: Error): string {
  return isAppError(failure) && failure.code === "conflict"
    ? failure.message
    : "Could not change notifications. Check your connection and try again.";
}

/**
 * Turning pushes on and off on this phone, and Not now (D-246). Turning on shows the system's prompt
 * first; the choice is kept only once AMPM has the phone, so a failure leaves the offer standing.
 *
 *   const { turnOn, isBusy } = usePushSwitch(phone);
 */
export function usePushSwitch({ userId, refresh }: Pick<PhonePush, "userId" | "refresh">) {
  const toast = useToast();
  const register = useRegisterPushDevice();
  const remove = useRemovePushDevice();
  const keep = async (choice: "on" | "off") => {
    if (userId) await PUSH_PHONE.keepChoice(userId, choice);
    await refresh();
  };
  const onError = (failure: Error) => toast.show({ title: failureLine(failure), tone: "danger" });
  const turnOn = useMutation({
    mutationFn: async () => {
      if ((await PUSH_PHONE.ask()) !== "granted") {
        await keep("off");
        return false;
      }
      await register.mutateAsync(await PUSH_PHONE.registration());
      await keep("on");
      return true;
    },
    onSuccess: (isOn) => toast.show(isOn ? TURNED_ON : REFUSED_BY_PHONE),
    onError,
  });
  const turnOff = useMutation({
    mutationFn: async () => {
      await remove.mutateAsync();
      await PUSH_PHONE.forget();
      await keep("off");
    },
    onError,
  });
  return {
    turnOn: () => turnOn.mutate(),
    turnOff: () => turnOff.mutate(),
    notNow: () => void keep("off"),
    isBusy: turnOn.isPending || turnOff.isPending,
  };
}
