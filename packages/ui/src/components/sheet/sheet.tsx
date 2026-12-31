import { useContext, useEffect, useState } from "react";
import { Keyboard, Platform } from "react-native";

import { UnsavedFieldsContext } from "../../hooks/use-unsaved-field";
import { createUnsavedFields } from "../../lib/unsaved-fields";
import { LeaveQuestion } from "./leave-question";
import { PageHoldContext } from "./page-hold";
import { SheetFrame, type SheetFrameProps } from "./sheet-frame";
import { useSheetPage } from "./sheet-page";
import { WindowStackContext } from "./window-stack";

export interface SheetProps extends SheetFrameProps {
  /**
   * Whether a press outside, the cross, Escape or Back asks first once something in the sheet has
   * changed; it does unless this is `false`. A sheet whose choices apply as they are made has nothing
   * to lose, and a picker little: those say `false`.
   */
  readonly asksBeforeClosing?: boolean | undefined;
}

/** What the fields in the sheet hold, from its opening to its closing, and whether any was touched. */
function useSheetFields(open: boolean) {
  const [isTouched, setIsTouched] = useState(false);
  const [fields] = useState(() => {
    const own = createUnsavedFields();
    const beforeChange = (): void => {
      own.beforeChange();
      setIsTouched(true);
    };
    return { ...own, beforeChange };
  });
  if (isTouched && !open) setIsTouched(false);
  useEffect(() => {
    if (!open) fields.forget();
  }, [open, fields]);
  return { fields, isTouched };
}

/**
 * Whether the sheet asks "Leave without saving?" just now, and what closing it and each answer do. It asks
 * as well once another page came in front of its own, over that page; whoever stays is taken back.
 */
function useLeaveQuestion(open: boolean, onClose: () => void, hasChanges: () => boolean) {
  const [isAsking, setIsAsking] = useState(false);
  if (isAsking && !open) setIsAsking(false);
  const drop = (): void => setIsAsking(false);
  const closeOrAsk = (): void => {
    if (!hasChanges()) return onClose();
    // A phone's keyboard would cover the question. A browser gives the field its focus back itself.
    if (Platform.OS !== "web") Keyboard.dismiss();
    setIsAsking(true);
  };
  const page = useSheetPage({ open, onCovered: closeOrAsk, isAsking, onBack: drop });
  // Away, the question stands until the page is back: without it the sheet, and its words, would go.
  const stay = page.isAway ? page.goBack : drop;
  const leave = (): void => {
    drop();
    onClose();
  };
  const close = isAsking ? stay : closeOrAsk;
  return { isAsking, stay, leave, close, page };
}

/**
 * A modal panel on paper: a bottom sheet below 768, a centred dialog from there, both on a midnight 70%
 * scrim, with a Cormorant Garamond title and a close button.
 * Focus stays inside (React Native Web traps it, native treats it as a modal view), the scrim and the
 * close button both dismiss (the browser's Escape too), the motion respects reduced motion.
 *
 * Once a field in it has changed, those ask "Leave without saving?" first, so a stray press never costs
 * what was typed or ticked. The parent's own buttons and its `open` close it at once: a Cancel is meant.
 *
 * It goes with its page: when a link or a notification brings another one in front, it closes, or asks
 * first in the same way (`SheetPageContext`).
 *
 *   <Sheet open={open} onClose={close} title="Edit note" footer={<Button onPress={save}>Save</Button>}>...</Sheet>
 *   <Sheet open={open} onClose={close} title="Filters" asksBeforeClosing={false}>...</Sheet>
 */
export function Sheet({ open, onClose, asksBeforeClosing = true, ...frame }: SheetProps) {
  const { fields, isTouched } = useSheetFields(open);
  const PageHold = useContext(PageHoldContext);
  const { isAsking, stay, leave, close, page } = useLeaveQuestion(
    open,
    onClose,
    () => asksBeforeClosing && fields.hasChanges(),
  );
  return (
    <UnsavedFieldsContext value={fields}>
      <WindowStackContext value={page.onWindowOver}>
        <SheetFrame
          {...frame}
          open={page.isShown}
          onClose={close}
          onDismiss={page.onDismiss}
          isAsking={isAsking}
          question={
            <LeaveQuestion
              isOpen={open && isAsking}
              onStay={stay}
              onLeave={leave}
              testID={frame.testID}
            />
          }
        />
      </WindowStackContext>
      {PageHold ? (
        <PageHold isHeld={open && asksBeforeClosing && isTouched} onBack={close} />
      ) : null}
    </UnsavedFieldsContext>
  );
}
