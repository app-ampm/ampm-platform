import { useContext, useEffect, useState } from "react";
import { Keyboard, Platform } from "react-native";

import { UnsavedFieldsContext } from "../../hooks/use-unsaved-field";
import { createUnsavedFields } from "../../lib/unsaved-fields";
import { LeaveQuestion } from "./leave-question";
import { PageHoldContext } from "./page-hold";
import { SheetFrame, type SheetFrameProps } from "./sheet-frame";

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

/** Whether the sheet asks "Leave without saving?" just now, and what closing it and each answer do. */
function useLeaveQuestion(open: boolean, onClose: () => void, hasChanges: () => boolean) {
  const [isAsking, setIsAsking] = useState(false);
  if (isAsking && !open) setIsAsking(false);
  const ask = (): void => {
    // A phone's keyboard would cover the question. A browser gives the field its focus back itself.
    if (Platform.OS !== "web") Keyboard.dismiss();
    setIsAsking(true);
  };
  const stay = (): void => setIsAsking(false);
  const leave = (): void => {
    setIsAsking(false);
    onClose();
  };
  const close = (): void => {
    if (isAsking) stay();
    else if (hasChanges()) ask();
    else onClose();
  };
  return { isAsking, stay, leave, close };
}

/**
 * A modal panel on paper: a bottom sheet below 768, a centred dialog from there, both on a midnight 70%
 * scrim, with a Rozha One title and a close button.
 * Focus stays inside (React Native Web traps it, native treats it as a modal view), the scrim and the
 * close button both dismiss (the browser's Escape too), the motion respects reduced motion.
 *
 * Once a field in it has changed, those ask "Leave without saving?" first, so a stray press never costs
 * what was typed or ticked. The parent's own buttons and its `open` close it at once: a Cancel is meant.
 *
 *   <Sheet open={open} onClose={close} title="Edit note" footer={<Button onPress={save}>Save</Button>}>...</Sheet>
 *   <Sheet open={open} onClose={close} title="Filters" asksBeforeClosing={false}>...</Sheet>
 */
export function Sheet({ open, onClose, asksBeforeClosing = true, ...frame }: SheetProps) {
  const { fields, isTouched } = useSheetFields(open);
  const PageHold = useContext(PageHoldContext);
  const { isAsking, stay, leave, close } = useLeaveQuestion(
    open,
    onClose,
    () => asksBeforeClosing && fields.hasChanges(),
  );
  return (
    <UnsavedFieldsContext value={fields}>
      <SheetFrame
        {...frame}
        open={open}
        onClose={close}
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
      {PageHold ? (
        <PageHold isHeld={open && asksBeforeClosing && isTouched} onBack={close} />
      ) : null}
    </UnsavedFieldsContext>
  );
}
