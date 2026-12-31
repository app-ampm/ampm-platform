import { useRef, useState, type ReactNode } from "react";
import { KeyboardAvoidingView, Modal, Platform, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { spacingPx } from "@ampm/tokens";

import { uiCopy } from "../../copy";
import { useReducedMotion } from "../../hooks/use-reduced-motion";
import { cn } from "../../lib/cn";
import { focusFirstField } from "../../lib/focus-first-field";
import { useLayoutAt } from "../layout/use-layout-at";
import { keyboardAvoidance } from "../screen/screen";
import { ToastLayer } from "../toast";
import { dialogName } from "./dialog-name";
import { SheetPanel, sheetMargin, sheetPlace, type SheetTone } from "./sheet-panel";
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
  /** `panel` (default) for a form, `ivory` where the sheet asks for a yes. */
  readonly tone?: SheetTone | undefined;
  /** A dialog wide enough for pictures; a phone's sheet is as wide as its window either way. */
  readonly isWide?: boolean | undefined;
  readonly closeLabel?: string | undefined;
  readonly testID?: string | undefined;
}

interface QuestionProps {
  /** A question over the panel, in its window. */
  readonly question?: ReactNode | undefined;
  readonly isAsking?: boolean | undefined;
  /** The window has slid away; iOS alone says so. */
  readonly onDismiss?: (() => void) | undefined;
}

interface RoomProps {
  readonly isDialog: boolean;
  readonly testID: string | undefined;
  readonly children: ReactNode;
}

interface KeyboardRoomProps extends RoomProps {
  /** What toasts take of the room, from its top. */
  readonly toastRoom: number;
}

/**
 * What the keyboard and the toasts leave of the window, with the panel at its foot or, a dialog, in its
 * middle. A toast moves neither: only a panel tall enough to reach it gets shorter.
 */
function SheetRoom({ isDialog, toastRoom, testID, children }: KeyboardRoomProps) {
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
      // Over the scrim, which takes every press beside the panel.
      pointerEvents="box-none"
      testID={testID ? `${testID}-keyboard` : undefined}
    >
      <View
        className={isDialog ? "grow" : ""}
        // A run-time number: a toast is as tall as its words.
        style={{ minHeight: toastRoom }}
        pointerEvents="none"
        testID={testID ? `${testID}-toast-room` : undefined}
      />
      {children}
      {isDialog ? <View className="grow" pointerEvents="none" /> : null}
    </KeyboardAvoidingView>
  );
}

interface WindowProps extends RoomProps {
  readonly open: boolean;
  readonly onClose: () => void;
  readonly closeLabel: string;
  readonly question: ReactNode;
}

/** All that stands in the window: the scrim, then the panel, a question about it and the toasts. */
function SheetWindow({ open, question, children, onClose, closeLabel, ...room }: WindowProps) {
  const insets = useSafeAreaInsets();
  const { isDialog, testID } = room;
  const [toastReach, setToastReach] = useState(0);
  const margin = isDialog ? spacingPx["6"] : insets.top;
  return (
    // While it slides away its buttons are still on screen: a second press must not send again.
    <View className="flex-1" pointerEvents={open ? "auto" : "none"}>
      <SheetScrim onClose={onClose} label={closeLabel} testID={testID} />
      <View
        className={cn("flex-1", sheetMargin(isDialog))}
        // A run-time number: the tallest sheet stops below a phone's clock, where iOS takes every touch.
        style={isDialog ? undefined : { paddingTop: insets.top }}
        pointerEvents="box-none"
        // What VoiceOver reads: it skips the scrim beside this, and still reaches a toast in it. The one
        // modal view in the window: iOS reads the innermost alone, so on the panel it would hide the toast.
        accessibilityViewIsModal
        testID={testID ? `${testID}-room` : undefined}
      >
        <SheetRoom {...room} toastRoom={Math.max(0, toastReach - margin)}>
          {children}
        </SheetRoom>
        {question}
        <ToastLayer isOpen={open} onReach={setToastReach} />
      </View>
    </View>
  );
}

/**
 * What a `Sheet` looks like: the window over the page, the scrim and the paper panel. Every way to
 * dismiss it (the scrim, the cross, Escape, a phone's Back) is one `onClose`; `Sheet` decides whether
 * that closes it or asks first. A screen reader calls it by its title, and on a computer it opens with
 * the focus in its first field. Toasts are drawn in it while it is the topmost: it covers the page's.
 */
export function SheetFrame({
  open,
  onClose,
  size = "auto",
  tone = "panel",
  isWide = false,
  closeLabel = uiCopy.close,
  testID,
  question,
  isAsking = false,
  onDismiss,
  ...content
}: SheetFrameProps & QuestionProps) {
  const reducedMotion = useReducedMotion();
  const isDialog = useLayoutAt("md");
  const dialog = useRef(null);
  const animationType = reducedMotion ? "none" : isDialog ? "fade" : "slide";
  const panel = { isDialog, size, tone, isWide, closeLabel, onClose, testID, isCovered: isAsking };
  return (
    <Modal
      ref={dialog}
      visible={open}
      transparent
      animationType={animationType}
      onRequestClose={onClose}
      onShow={() => focusFirstField(dialog.current)}
      onDismiss={onDismiss}
      {...dialogName(content.title)}
      statusBarTranslucent
      testID={testID}
    >
      <SheetWindow {...{ open, isDialog, onClose, closeLabel, question, testID }}>
        <SheetPanel {...content} {...panel} />
      </SheetWindow>
    </Modal>
  );
}
