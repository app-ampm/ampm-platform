import { usePutWelcomeAway } from "@ampm/api-client";
import type { MeResponse } from "@ampm/core";
import { useToast } from "@ampm/ui";

import { welcomeFor, type Welcome } from "./help.format";

/**
 * The welcome of a new colleague, while it is there, and the way to put it away (D-476). Call it on the page and not in
 * the card, which is gone by the time that AMPM may say it did not hear.
 *
 *   const { welcome, putAway } = useWelcome(me.data);
 *   return welcome ? <WelcomeCard welcome={welcome} onDone={putAway} /> : null;
 */
export function useWelcome(me: MeResponse | undefined): {
  readonly welcome: Welcome | null;
  readonly putAway: () => void;
} {
  const toast = useToast();
  const { mutate } = usePutWelcomeAway();
  const putAway = (): void =>
    mutate(undefined, {
      onError: () =>
        toast.show({ title: "Your welcome is back. Try again in a minute", tone: "danger" }),
    });
  return { welcome: welcomeFor(me), putAway };
}
