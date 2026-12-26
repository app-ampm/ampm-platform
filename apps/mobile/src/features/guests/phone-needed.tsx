import { useState } from "react";

import { useGuestSettings } from "@ampm/api-client";
import { Callout } from "@ampm/ui";

import { GuestAskingSheet } from "./guest-asking-sheet";
import { useGuestPermissions } from "./use-guest-permissions";

/** Whether the wedding has no phone its guests can ring, without which no link of theirs is made (D-364). */
export const useIsPhoneNeeded = (projectId: string): boolean => {
  const { data } = useGuestSettings(projectId);
  return data !== undefined && !data.rsvpPhone;
};

/**
 * Says that guests have nobody to ring yet, and opens where the number is written; nothing once there is one. For the
 * pages that give a guest a link.
 *
 *   <PhoneNeeded projectId={projectId} />
 */
export function PhoneNeeded({ projectId }: { readonly projectId: string }) {
  const { canSetAsking } = useGuestPermissions();
  const [isOpen, setOpen] = useState(false);
  const isNeeded = useIsPhoneNeeded(projectId);
  return (
    <>
      {isNeeded ? (
        <Callout
          kind="warning"
          title="Guests have nobody to ring yet"
          action={
            canSetAsking ? { label: "Write the phone", onPress: () => setOpen(true) } : undefined
          }
          testID="phone-needed"
        >
          Every link has a phone on its page, for whoever needs help. Write it first.
        </Callout>
      ) : null}
      <GuestAskingSheet projectId={projectId} isOpen={isOpen} onClose={() => setOpen(false)} />
    </>
  );
}
