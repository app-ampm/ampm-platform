import { View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Button, PhotoHero, Screen, Text } from "@ampm/ui";

import { ClockOverPicture } from "@/components/clock-over-picture";
import { IvoryFoot } from "@/features/approvals/ivory-foot";
import { useFootForAnswers } from "@/features/approvals/use-foot-for-answers";
import { PictureStrip } from "@/features/designs/picture-strip";
import { WriteCommentSheet } from "@/features/designs/write-comment-sheet";
import { useWeddingStops } from "@/features/own-weddings/use-wedding-stops";
import { WeddingStopNote } from "@/features/own-weddings/wedding-stop-note";
import { VersionBar } from "@/features/shown-versions/version-bar";

import { DesignAnswers } from "./design-answers";
import { DesignComments, DesignStanding } from "./design-words";
import type { DesignLayoutProps } from "./desk-design";
import { fromLine } from "./family-designs.format";
import { useDesignAsked } from "./use-design-asked";

type TopProps = Pick<DesignLayoutProps, "design" | "stage" | "onBack">;

/** The picture running out into the page, with the name at its foot. A press on it says something of that place. */
function DesignTop({ design, stage, onBack }: TopProps) {
  const insets = useSafeAreaInsets();
  return (
    // Clear of the status bar, whose height is the device's own measure: nothing of a design is hidden.
    <View style={{ paddingTop: insets.top }}>
      <ClockOverPicture />
      <PhotoHero
        photo={{
          picture: (
            <View className="flex-1 bg-surface">
              {stage("h-64 w-full bg-surface")}
              {/* Beside the picture rather than over it in the hero, whose rows would take the presses meant for it. */}
              <Button
                variant="night"
                size="sm"
                icon="arrow-left"
                accessibilityLabel="All designs"
                onPress={onBack}
                className="absolute left-5 top-2"
                testID="family-design-back"
              />
            </View>
          ),
        }}
        fade="card"
        className="min-h-80"
      >
        <Text variant="display" className="px-5 pb-1.5 text-5.5xl">
          {design.title}
        </Text>
      </PhotoHero>
    </View>
  );
}

/**
 * One design on a phone (AmApprovals): the picture with its numbers at the top, then its versions and what was said, and
 * the answer that is asked of the family along the foot, in place of the menu while it is asked.
 *
 *   <PhoneDesign {...{ projectId, design, version, talk, stage, pictureId, onShow, onChoose, onBack, tabBar }} />
 */
export function PhoneDesign(props: DesignLayoutProps) {
  const { projectId, design, version, talk, pictureId, onShow, onChoose, tabBar } = props;
  const { asked } = useDesignAsked(projectId, design, version);
  const hasFoot = useFootForAnswers();
  const foot =
    hasFoot && asked?.isYours ? (
      <IvoryFoot>
        <DesignAnswers version={version} approval={asked.approval} look="foot" />
      </IvoryFoot>
    ) : undefined;
  return (
    <Screen
      width="full"
      edges="bleed"
      footer={foot}
      tabBar={foot ? undefined : tabBar}
      contentClassName="grow gap-0 px-0 pt-0"
      testID="family-design"
    >
      <DesignTop {...props} />
      <View className="gap-5 px-5 pt-4">
        <Text className="text-md">{fromLine(design, version)}</Text>
        <VersionBar record={design} version={version} onChoose={onChoose} testID="design" />
        <PictureStrip pictures={version.pictures} shownId={pictureId} onShow={onShow} />
        <WeddingStopNote stop={useWeddingStops()(projectId)} />
        {version.summary ? <Text>{version.summary}</Text> : null}
        <DesignComments {...{ projectId, design, version, talk, onShow }} />
        <DesignStanding {...{ projectId, design, version }} isAskedAtFoot={Boolean(foot)} />
      </View>
      <WriteCommentSheet talk={talk} reader="client" />
    </Screen>
  );
}
