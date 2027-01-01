import { View } from "react-native";

import type { DesignDetail, DesignVersion } from "@ampm/core";
import { Stack, Text } from "@ampm/ui";

import { Panel } from "@/components/panel";
import { DesignThreads } from "@/features/designs/design-threads";
import type { DesignTalk } from "@/features/designs/use-design-talk";
import { WriteAboutAll } from "@/features/designs/write-about-all";

import { versionStands } from "./designs.format";
import { isTalkedAbout } from "./next-step";
import type { DesignRights } from "./use-design-permissions";

export interface FamilySaidProps {
  readonly design: DesignDetail;
  readonly version: DesignVersion;
  /** What they wrote on it; left out for a reader it isn't for, and of a version they haven't seen. */
  readonly talk: DesignTalk | undefined;
  readonly rights: DesignRights;
  /** Shows the picture a comment points at. */
  readonly onShow: (pictureId: string) => void;
}

/** Their answer to the version, in their own words where they gave any. */
function Answered({ version }: Pick<FamilySaidProps, "version">) {
  const { answer } = version;
  if (!answer) return null;
  return (
    <View className="border-t border-subtle py-3.5" testID="design-their-answer">
      {answer.comment ? (
        <Text weight="semibold" tone="primary" className="text-md">
          {`“${answer.comment}”`}
        </Text>
      ) : null}
      <Text className="text-md">{`${versionStands(version, new Date())}.`}</Text>
    </View>
  );
}

type TalkProps = Omit<FamilySaidProps, "talk"> & { readonly talk: DesignTalk };

/** What they wrote by the numbers on the pictures, with the way to answer and to write to them about all of it. */
function Talk({ design, version, talk, rights, onShow }: TalkProps) {
  const canWrite = rights.canTalk && isTalkedAbout(design, version);
  return (
    <Stack gap={4.5} testID="family-talk">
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

/**
 * What the family says about the version that is looked at: their answer to it, then what they wrote on it, the only part
 * that needs the right to read their comments (ADesignTeam, D-337). Never the team's own notes: those stand apart, and
 * never reach them. Nothing where they said nothing and can't any more.
 *
 *   <FamilySaid {...{ design, version, talk, rights }} onShow={show} />
 */
export function FamilySaid({ talk, ...props }: FamilySaidProps) {
  const { design, version } = props;
  const isTalk = talk && (isTalkedAbout(design, version) || talk.threads.length > 0);
  if (!isTalk && !version.answer) return null;
  return (
    <Panel title="What the family said" testID="family-said">
      <Answered version={version} />
      {isTalk ? <Talk {...props} talk={talk} /> : null}
    </Panel>
  );
}
