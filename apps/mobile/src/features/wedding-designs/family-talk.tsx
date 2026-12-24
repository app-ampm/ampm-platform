import type { DesignDetail, DesignVersion } from "@ampm/core";
import { lastSeenVersionOf } from "@ampm/policy";
import { Stack, Text } from "@ampm/ui";

import { DesignThreads } from "@/features/designs/design-threads";
import type { DesignTalk } from "@/features/designs/use-design-talk";
import { WriteAboutAll } from "@/features/designs/write-about-all";

import type { DesignRights } from "./use-design-permissions";

export interface FamilyTalkProps {
  readonly design: DesignDetail;
  readonly version: DesignVersion;
  readonly talk: DesignTalk;
  readonly rights: DesignRights;
  /** Shows the picture a comment points at. */
  readonly onShow: (pictureId: string) => void;
}

/** Whether AMPM can still write about this version: the newest the family was shown, on a design in use. */
export const isTalkedAbout = (
  { versions }: Pick<DesignDetail, "versions">,
  { id }: Pick<DesignVersion, "id">,
): boolean => lastSeenVersionOf(versions)?.id === id;

/**
 * What the family says about the version that is looked at, by the numbers on its pictures, with the way to answer and to
 * write to them about all of it (Admin-Designs, D-337). Never the team's own notes: those stand apart, and never reach
 * them.
 *
 *   <FamilyTalk {...{ design, version, talk, rights }} onShow={show} />
 */
export function FamilyTalk({ design, version, talk, rights, onShow }: FamilyTalkProps) {
  const isOpen = isTalkedAbout(design, version);
  const canWrite = rights.canTalk && isOpen;
  if (!isOpen && talk.threads.length === 0) return null;
  return (
    <Stack gap={3.5} testID="family-talk">
      <Text weight="bold" accessibilityRole="header">
        What the family says
      </Text>
      <DesignThreads
        talk={talk}
        reader="ampm"
        empty="Nothing yet. They can write on the picture."
        canWrite={canWrite}
        onShow={onShow}
      />
      {canWrite ? (
        <WriteAboutAll talk={talk} versionId={version.id} placeholder="Write to the family" />
      ) : null}
    </Stack>
  );
}
