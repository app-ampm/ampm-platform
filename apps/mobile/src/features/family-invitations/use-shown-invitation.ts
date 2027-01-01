import { useState } from "react";

import type { ClientInvitationDetail, ClientInvitationVersion, ShownPicture } from "@ampm/core";

import { useSide, type SideChoice } from "@/features/invitations/use-side";

export interface ShownInvitation {
  readonly picture: ShownPicture | undefined;
  readonly showPicture: (pictureId: string) => void;
  readonly words: SideChoice;
}

/** The newest version they were shown until another is chosen; none until the invitation is read. */
export function useChosenVersion(invitation: Pick<ClientInvitationDetail, "versions"> | undefined) {
  const versions = invitation?.versions ?? [];
  const [chosenId, choose] = useState<string | null>(null);
  return { version: versions.find(({ id }) => id === chosenId) ?? versions[0], choose };
}

/**
 * Which picture of a version is looked at and whose words are read, for the phone's page and the desk's alike. Key the
 * component that uses it by the version: another has pictures and words of its own.
 *
 *   const { picture, showPicture, words } = useShownInvitation(version);
 */
export function useShownInvitation({ pictures, words }: ClientInvitationVersion): ShownInvitation {
  const [pictureId, showPicture] = useState<string | null>(null);
  return {
    picture: pictures.find(({ id }) => id === pictureId) ?? pictures[0],
    showPicture,
    words: useSide(words),
  };
}
