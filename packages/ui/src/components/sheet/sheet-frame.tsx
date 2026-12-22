import { useRef, type ReactNode } from "react";
import { KeyboardAvoidingView, Modal, Platform, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { uiCopy } from "../../copy";
import { useReducedMotion } from "../../hooks/use-reduced-motion";
import { cn } from "../../lib/cn";
import { focusFirstField } from "../../lib/focus-first-field";
import { useLayoutAt } from "../layout/use-layout-at";
import { keyboardAvoidance } from "../screen/screen";
import { dialogName } from "./dialog-name";
import { SheetPanel, sheetMargin, sheetPlace } from "./sheet-panel";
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

interface RoomProps {
  readonly isDialog: boolean;
  readonly isAsking: boolean;
  readonly testID: string | undefined;
  readonly children: ReactNode;
}

/** What the keyboard leaves of the window, with the panel at its foot or, a dialog, in its middle. */
function SheetKeyboardRoom({ isDialog, isAsking, testID, children }: RoomProps) {
  const insets = useSafeAreaInsets();
  // The sheet itself has to rise, its button with it, so it is lifted as a screen that doesn't scroll is.
  const keyboard = keyboardAvoidance(Platform.OS, false, true);
  return (
    <KeyboardAvoidingView
      behavior={keyboard.behavior}
      enabled={keyboard.enabled}
      // What a sheet keeps clear for the home indicator may go under the keyboard: that is over it.
      keyboardVerticalOffset={isDialog ? 0 : -insets.bottom}
      className={cn("flex-1", sheetPlace(isDialog))}
      // Over the scrim, which takes every press beside the panel and which VoiceOver skips.
      pointerEvents="box-none"
      accessibilityViewIsModal={!isAsking}
      testID={testID ? `${testID}-keyboard` : undefined}
    >
      {children}
    </KeyboardAvoidingView>
  );
}

/**
 * What a `Sheet` looks like: the window over the page, the scrim and the paper panel. Every way to
 * dismiss it (the scrim, the cross, Escape, a phone's Back) is one `onClose`; `Sheet` decides whether
 * that closes it or asks first. A screen reader calls it by its title, and on a computer it opens with
 * the focus in its first field.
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
  const dialog = useRef(null);
  const animationType = reducedMotion ? "none" : isDialog ? "fade" : "slide";
  const panel = { isDialog, size, closeLabel, onClose, testID, isCovered: isAsking };
  return (
    <Modal
      ref={dialog}
      visible={open}
      transparent
      animationType={animationType}
      onRequestClose={onClose}
      onShow={() => focusFirstField(dialog.current)}
      {...dialogName(content.title)}
      statusBarTranslucent
      testID={testID}
    >
      <View
        className={cn("flex-1", sheetMargin(isDialog))}
        // A run-time number: the tallest sheet stops below a phone's clock, where iOS takes every touch.
        style={isDialog ? undefined : { paddingTop: insets.top }}
        // While it slides away its buttons are still on screen: a second press must not send again.
        pointerEvents={open ? "auto" : "none"}
        testID={testID ? `${testID}-room` : undefined}
      >
        <SheetScrim onClose={onClose} label={closeLabel} testID={testID} />
        <SheetKeyboardRoom {...{ isDialog, isAsking, testID }}>
          <SheetPanel {...content} {...panel} />
        </SheetKeyboardRoom>
        {question}
      </View>
    </Modal>
  );
}
