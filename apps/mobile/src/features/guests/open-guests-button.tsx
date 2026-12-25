import { Button } from "@ampm/ui";

import { usePageLink } from "@/navigation/use-page-link";

import { guestsHref } from "./guests.format";
import { useGuestPermissions } from "./use-guest-permissions";

export interface OpenGuestsButtonProps {
  readonly projectId: string;
}

/**
 * From a wedding to its guests, for whoever reads them; nothing while the guest list is off.
 *
 *   <OpenGuestsButton projectId={wedding.id} />
 */
export function OpenGuestsButton({ projectId }: OpenGuestsButtonProps) {
  const link = usePageLink();
  if (!useGuestPermissions().canOpen) return null;
  return (
    <Button
      variant="secondary"
      size="sm"
      {...link(guestsHref(projectId))}
      accessibilityLabel="Open the guest list"
      testID="wedding-guests-link"
    >
      Open
    </Button>
  );
}
