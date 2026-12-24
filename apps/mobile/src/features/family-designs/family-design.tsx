import { useState, type ReactNode } from "react";

import type { ClientDesignDetail, ClientDesignVersion } from "@ampm/core";
import { Button, Card, Columns, Screen, Stack } from "@ampm/ui";

import { BackLink } from "@/components/back-link";
import { PicturePage } from "@/components/picture-page";
import { DesignCover } from "@/features/designs/design-cover";
import { DesignStage } from "@/features/designs/design-stage";
import { PictureStrip } from "@/features/designs/picture-strip";
import { useDesignTalk } from "@/features/designs/use-design-talk";
import { WriteCommentSheet } from "@/features/designs/write-comment-sheet";
import { useWeddingStops } from "@/features/own-weddings/use-wedding-stops";
import { WeddingStopNote } from "@/features/own-weddings/wedding-stop-note";
import { VersionChoice } from "@/features/shown-versions/version-choice";
import { useWindowClass } from "@/navigation/use-window-class";

import { DesignWords } from "./design-words";

const BACK = "Your designs";
const BACK_LABEL = "Back to your designs";

export interface FamilyDesignProps {
  readonly projectId: string;
  readonly design: ClientDesignDetail;
  readonly onBack: () => void;
  readonly tabBar?: ReactNode;
}

interface LayoutProps extends Pick<FamilyDesignProps, "onBack" | "tabBar"> {
  readonly stage: (className: string) => ReactNode;
  /** The version's other pictures, in small. */
  readonly strip: ReactNode;
  readonly versions: ReactNode;
  readonly note: ReactNode;
  readonly words: ReactNode;
  readonly children: ReactNode;
}

/** Portal-Approve: the picture with the versions under it, and the words on paper beside it. */
function DeskDesign({
  onBack,
  tabBar,
  stage,
  strip,
  versions,
  note,
  words,
  children,
}: LayoutProps) {
  return (
    <Screen
      width="split"
      tabBar={tabBar}
      header={<BackLink label={BACK} onPress={onBack} testID="family-design-back" />}
      testID="family-design"
    >
      {note}
      <Columns ratios={[2.2, 1]} at="lg" gap={4.5} align="start">
        <Stack gap={3.5}>
          {stage("h-96 w-full rounded-3xl lg:h-160")}
          {strip}
          {versions}
        </Stack>
        <Card tone="paper" className="rounded-3xl p-6">
          {words}
        </Card>
      </Columns>
      {children}
    </Screen>
  );
}

/** App-Approve: the picture up under the status bar, and the rest on the page's own night below it. */
function PhoneDesign({
  onBack,
  tabBar,
  stage,
  strip,
  versions,
  note,
  words,
  children,
}: LayoutProps) {
  return (
    <PicturePage
      height="own"
      sheet="night"
      tabBar={tabBar}
      picture={stage("h-80 w-full")}
      controls={
        // On its own, not in a row: a row would take the presses meant for the picture beside it.
        <Button
          variant="paper"
          size="sm"
          icon="arrow-left"
          accessibilityLabel={BACK_LABEL}
          onPress={onBack}
          testID="family-design-back"
        />
      }
      testID="family-design"
    >
      {versions}
      {strip}
      {note}
      {words}
      {children}
    </PicturePage>
  );
}

interface VersionProps extends FamilyDesignProps {
  readonly version: ClientDesignVersion;
  readonly onChoose: (versionId: string) => void;
}

/** One version on the page: made afresh for another, whose pictures and comments are its own. */
function VersionPage({ projectId, design, version, onChoose, onBack, tabBar }: VersionProps) {
  const { isWide } = useWindowClass();
  const [shownId, show] = useState<string | null>(null);
  const picture = version.pictures.find(({ id }) => id === shownId) ?? version.pictures[0];
  const at = { projectId, designId: design.id, versionId: version.id, side: "client" } as const;
  const talk = useDesignTalk(at);
  const Layout = isWide ? DeskDesign : PhoneDesign;
  return (
    <Layout
      onBack={onBack}
      tabBar={tabBar}
      stage={(className) => (
        <DesignStage
          {...{ design, picture, talk, className }}
          reader="client"
          canPin={version.canComment}
        />
      )}
      strip={<PictureStrip pictures={version.pictures} shownId={picture?.id} onShow={show} />}
      versions={
        <VersionChoice
          {...{ version, onChoose }}
          versions={design.versions}
          coverOf={({ pictures }, size) => (
            <DesignCover design={design} url={pictures[0]?.thumbnailUrl} className={size} />
          )}
        />
      }
      note={<WeddingStopNote stop={useWeddingStops()(projectId)} />}
      words={<DesignWords {...{ projectId, design, version, talk }} onShow={show} />}
    >
      <WriteCommentSheet talk={talk} reader="client" />
    </Layout>
  );
}

/**
 * One design of the family's (CP-29, App-Approve and Portal-Approve, D-337): the newest version they were shown until
 * another is chosen, with its pictures, the comments pinned on them, and the family's answer.
 *
 *   <FamilyDesign projectId={wedding.id} design={design} onBack={back} tabBar={<AppTabBar />} />
 */
export function FamilyDesign(props: FamilyDesignProps) {
  const { versions } = props.design;
  const [chosenId, setChosenId] = useState<string | null>(null);
  const version = versions.find(({ id }) => id === chosenId) ?? versions[0];
  if (!version) return null;
  return <VersionPage key={version.id} {...props} version={version} onChoose={setChosenId} />;
}
