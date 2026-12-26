import { useState, type ReactNode } from "react";
import { Modal, ScrollView, View, type LayoutChangeEvent } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { uiCopy } from "../../copy";
import { useReducedMotion } from "../../hooks/use-reduced-motion";
import { Button } from "../button";
import { Image, type ImageProps } from "../image";
import { dialogName } from "../sheet/dialog-name";
import { useSheetPage } from "../sheet/sheet-page";
import { Text } from "../text";
import { ToastLayer } from "../toast";

export interface PictureViewerProps {
  readonly open: boolean;
  readonly onClose: () => void;
  readonly source: Exclude<ImageProps["source"], undefined>;
  /** What the picture shows; also what the window is called. */
  readonly alt: string;
  /** Under the picture; left out where nothing was written about it. */
  readonly caption?: string | undefined;
  readonly closeLabel?: string | undefined;
  /** What can be done with the picture, under its caption. */
  readonly children?: ReactNode;
  /** `memory` for one that isn't to stay on the phone. */
  readonly cachePolicy?: ImageProps["cachePolicy"];
  readonly testID?: string | undefined;
}

/** How much larger than the window the picture is drawn, to look at one part of it. */
const ZOOM = 2.5;

interface PictureProps extends Pick<PictureViewerProps, "source" | "alt" | "cachePolicy"> {
  readonly isLarge: boolean;
}

/** The picture whole in the window or larger than it, moved about by scrolling both ways. */
function Picture({ source, alt, cachePolicy, isLarge }: PictureProps) {
  const [room, setRoom] = useState({ width: 0, height: 0 });
  const measure = ({ nativeEvent: { layout } }: LayoutChangeEvent): void =>
    setRoom({ width: layout.width, height: layout.height });
  const scale = isLarge ? ZOOM : 1;
  return (
    <View className="min-h-0 flex-1" onLayout={measure}>
      <ScrollView scrollEnabled={isLarge} testID="picture-viewer-down">
        <ScrollView horizontal scrollEnabled={isLarge}>
          {/* Run-time numbers: a picture is as large as the window it is looked at in. */}
          <View style={{ width: room.width * scale, height: room.height * scale }}>
            <Image
              {...{ source, alt }}
              {...(cachePolicy ? { cachePolicy } : {})}
              radius="none"
              contentFit="contain"
              className="h-full w-full"
            />
          </View>
        </ScrollView>
      </ScrollView>
    </View>
  );
}

function Window(props: PictureViewerProps) {
  const { open, onClose, source, alt, caption, cachePolicy, children } = props;
  const { closeLabel = uiCopy.close } = props;
  const insets = useSafeAreaInsets();
  const [isLarge, setLarge] = useState(false);
  const { zoomIn, zoomOut } = uiCopy.pictureViewer;
  return (
    <View
      // A picture is looked at on night, whatever the page stands on.
      className="on-night flex-1 bg-surface"
      // Run-time numbers: what the phone keeps for its clock and its home bar.
      style={{ paddingTop: insets.top, paddingBottom: insets.bottom }}
      accessibilityViewIsModal
    >
      <View className="flex-row justify-end gap-2.5 px-4.5 py-2.5">
        <Button
          variant="paper"
          size="sm"
          icon={isLarge ? "zoom-out" : "zoom-in"}
          accessibilityLabel={isLarge ? zoomOut : zoomIn}
          onPress={() => setLarge(!isLarge)}
          testID="picture-viewer-zoom"
        />
        <Button
          variant="paper"
          size="sm"
          icon="x"
          accessibilityLabel={closeLabel}
          onPress={onClose}
          testID="picture-viewer-close"
        />
      </View>
      <Picture {...{ source, alt, cachePolicy, isLarge }} />
      {caption ? <Text className="px-4.5 py-3 text-center">{caption}</Text> : null}
      {children ? <View className="items-center px-4.5 pb-3">{children}</View> : null}
      <ToastLayer isOpen={open} />
    </View>
  );
}

/**
 * One picture over the whole window, to look at it closely (App-Approve's round button): whole at first, then larger and
 * moved about by scrolling. Escape, a phone's Back and another page that comes in front close it.
 *
 *   <PictureViewer open={isOpen} onClose={close} source={{ uri }} alt="The sangeet stage" />
 */
export function PictureViewer(props: PictureViewerProps) {
  const { open, onClose, alt, testID } = props;
  const reducedMotion = useReducedMotion();
  const { isShown, onDismiss } = useSheetPage({ open, onCovered: onClose });
  return (
    <Modal
      visible={isShown}
      animationType={reducedMotion ? "none" : "fade"}
      onRequestClose={onClose}
      onDismiss={onDismiss}
      {...dialogName(alt)}
      statusBarTranslucent
      testID={testID}
    >
      <Window {...props} open={isShown} />
    </Modal>
  );
}
