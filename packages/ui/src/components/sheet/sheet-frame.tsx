import type { ReactNode } from "react";
import { Modal, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { uiCopy } from "../../copy";
import { useReducedMotion } from "../../hooks/use-reduced-motion";
import { cn } from "../../lib/cn";
import { useLayoutAt } from "../layout/use-layout-at";
import { SheetPanel, sheetPlace } from "./sheet-panel";
import { SheetScrim } from "./sheet-scrim";

export interface SheetFrameProps {
  readonly open: boolean;
  readonly onClose: () => void;
  readonly title: string;
  readonly children: ReactNode;
  /** Actions pinned under the content. */
  readonly footer?: ReactNode | undefined;
  /** `auto` grows with the content, `half` and `full` are fixed heights. Ignored by the dialog. */
  readonly size?: "auto" | "half" | "full" | undefined;
  readonly closeLabel?: string | undefined;
  readonly testID?: string | undefined;
}

interface QuestionProps {
  /** A question over the panel, in its window. */
  readonly question?: ReactNode | undefined;
  readonly isAsking?: boolean | undefined;
}

/**
 * What a `Sheet` looks like: the window over the page, the scrim and the paper panel. Every way to
 * dismiss it (the scrim, the cross, Escape, a phone's Back) is one `onClose`; `Sheet` decides whether
 * that closes it or asks first.
 */
export function SheetFrame({
  open,
  onClose,
  size = "auto",
  closeLabel = uiCopy.close,
  testID,
  question,
  isAsking = false,
  ...content
}: SheetFrameProps & QuestionProps) {
  const insets = useSafeAreaInsets();
  const reducedMotion = useReducedMotion();
  const isDialog = useLayoutAt("md");
  const animationType = reducedMotion ? "none" : isDialog ? "fade" : "slide";
  return (
    <Modal
      visible={open}
      transparent
      animationType={animationType}
      onRequestClose={onClose}
      statusBarTranslucent
      testID={testID}
    >
      <View
        className={cn("flex-1", sheetPlace(isDialog))}
        // A run-time number: the tallest sheet stops below a phone's clock, where iOS takes every touch.
        style={isDialog ? undefined : { paddingTop: insets.top }}
        // While it slides away its buttons are still on screen: a second press must not send again.
        pointerEvents={open ? "auto" : "none"}
        testID={testID ? `${testID}-room` : undefined}
      >
        <SheetScrim onClose={onClose} label={closeLabel} testID={testID} />
        <SheetPanel
          {...content}
          {...{ isDialog, size, closeLabel, onClose, testID }}
          isCovered={isAsking}
        />
        {question}
      </View>
    </Modal>
  );
}
