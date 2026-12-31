import type { ReactNode } from "react";

import { Stack, Text } from "@ampm/ui";

import { PictureStrip } from "@/features/designs/picture-strip";
import { WriteCommentSheet } from "@/features/designs/write-comment-sheet";
import { ShownPage } from "@/features/shown-versions/shown-page";
import { VersionBar } from "@/features/shown-versions/version-bar";

import { DesignComments, DesignStanding, type DesignCommentsProps } from "./design-words";
import { fromLine } from "./family-designs.format";

export interface DesignLayoutProps extends DesignCommentsProps {
  /** Its picture at its largest, in the size it is given. */
  readonly stage: (className: string) => ReactNode;
  readonly pictureId: string | undefined;
  readonly onChoose: (versionId: string) => void;
  readonly onBack: () => void;
  readonly tabBar?: ReactNode;
}

/**
 * One design from 768, and on a phone while it has no picture (AApprovals): the picture whole with its numbers, the
 * versions and what was said under it, and at the right the answer that is asked of the family.
 *
 *   <DeskDesign {...{ projectId, design, version, talk, stage, pictureId, onShow, onChoose, onBack, tabBar }} />
 */
export function DeskDesign(props: DesignLayoutProps) {
  const { projectId, design, version, talk, stage, pictureId } = props;
  const { onShow, onChoose, onBack, tabBar } = props;
  return (
    <ShownPage
      {...{ projectId, onBack, tabBar }}
      section="designs"
      title={design.title}
      subtitle={fromLine(design, version)}
      backLabel="All designs"
      ratio={2}
      main={
        <Stack gap={5}>
          {stage("aspect-video w-full rounded-md")}
          <VersionBar record={design} version={version} onChoose={onChoose} testID="design" />
          <PictureStrip pictures={version.pictures} shownId={pictureId} onShow={onShow} />
          {version.summary ? <Text>{version.summary}</Text> : null}
          <DesignComments {...{ projectId, design, version, talk, onShow }} />
        </Stack>
      }
      side={<DesignStanding {...{ projectId, design, version }} />}
      testID="family-design"
    >
      <WriteCommentSheet talk={talk} reader="client" />
    </ShownPage>
  );
}
