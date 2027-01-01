import type { ClientDesignDetail, ClientDesignVersion } from "@ampm/core";
import { Callout, Text } from "@ampm/ui";

import { Panel } from "@/components/panel";
import { DesignThreads } from "@/features/designs/design-threads";
import type { DesignTalk } from "@/features/designs/use-design-talk";
import { SaidPanel } from "@/features/shown-versions/said-panel";
import { SettledCard } from "@/features/shown-versions/settled-card";
import { isNewest } from "@/features/shown-versions/shown-version.format";
import { useWindowClass } from "@/navigation/use-window-class";

import { DesignAnswers } from "./design-answers";
import { useDesignAsked } from "./use-design-asked";
import { WriteAboutDesign } from "./write-about-design";

/* What stands about a design beside its picture, or under it on a phone (AApprovals, AmApprovals). */

export interface DesignPartsProps {
  readonly projectId: string;
  readonly design: ClientDesignDetail;
  /** The one on the page: the newest they were shown, or one before it. */
  readonly version: ClientDesignVersion;
}

export interface DesignCommentsProps extends DesignPartsProps {
  readonly talk: DesignTalk;
  readonly onShow: (pictureId: string) => void;
}

/** What is said about the version by the numbers on its pictures, and the field for more while it is open. */
export function DesignComments({ design, version, talk, onShow }: DesignCommentsProps) {
  const { isWide } = useWindowClass();
  const { canComment } = version;
  const { said, threads } = talk;
  const isEarlier = !isNewest(design, version);
  // Once it is settled they still can, but nothing asks them to.
  const isAsked = canComment && design.standing !== "approved";
  const isQuiet = !said.isPending && !said.isError && threads.length === 0;
  if (!canComment && isQuiet) return null;
  return (
    <Panel title="Comments" className="gap-4" testID="design-talk">
      {isAsked ? (
        <Text className="text-md" testID="design-how-to-pin">
          {`${isWide ? "Click" : "Tap"} the picture to put a comment on a place in it.`}
        </Text>
      ) : null}
      <DesignThreads talk={talk} reader="client" canWrite={canComment} onShow={onShow} />
      {canComment ? <WriteAboutDesign talk={talk} versionId={version.id} /> : null}
      {isEarlier && threads.length > 0 ? (
        <Text className="text-md">
          This was an earlier version, so its comments are only here to read.
        </Text>
      ) : null}
    </Panel>
  );
}

/** The answer that is asked of them, on the page's one ivory card; whose it is, where it isn't theirs. */
function Asking({ projectId, design, version }: DesignPartsProps) {
  const { asked } = useDesignAsked(projectId, design, version);
  if (!asked) return null;
  const answers = <DesignAnswers version={version} approval={asked.approval} look="stack" />;
  return asked.isYours ? (
    <Panel tone="ivory" title="Your decision" testID="design-decision">
      {answers}
    </Panel>
  ) : (
    answers
  );
}

export interface DesignStandingProps extends DesignPartsProps {
  /** The answer itself stands at a phone's foot. */
  readonly isAskedAtFoot?: boolean | undefined;
}

/**
 * Where the version stands with the family: the answer asked of them, what they said of it, or that it is settled; on the
 * sample wedding of a demo, what would stand here.
 *
 *   <DesignStanding projectId={wedding.id} design={design} version={version} />
 */
export function DesignStanding({ isAskedAtFoot = false, ...parts }: DesignStandingProps) {
  const { projectId, design, version } = parts;
  const { isSample } = useDesignAsked(projectId, design, version);
  const isNow = isNewest(design, version);
  if (isSample)
    return (
      <Callout kind="info" title="On your own wedding you answer here" testID="design-sample">
        You say yes, ask for changes or say no, and press the picture to say what you mean.
      </Callout>
    );
  if (isNow && design.standing === "approved")
    return <SettledCard approval={design.approval} version={version} />;
  if (!isNow || design.standing !== "waiting") return <SaidPanel version={version} />;
  return isAskedAtFoot ? null : <Asking {...parts} />;
}
