import { Platform, View } from "react-native";

import { uiCopy } from "../../copy";
import { cn } from "../../lib/cn";
import { ConfirmActions } from "../confirm-sheet/confirm-actions";
import { useLayoutAt } from "../layout/use-layout-at";
import { Text } from "../text";
import { SheetFrame } from "./sheet-frame";
import { SheetPanel, sheetMargin, sheetPlace } from "./sheet-panel";
import { SheetScrim } from "./sheet-scrim";

export interface LeaveQuestionProps {
  readonly isOpen: boolean;
  readonly onStay: () => void;
  readonly onLeave: () => void;
  /** The sheet's test id; the question's own ends in `-leave`. */
  readonly testID: string | undefined;
}

/**
 * "Leave without saving?" over a form with changes in it. In a browser it is a window of its own, which
 * takes the focus and gives it back. iOS can't take two windows away at once, so on a phone it stands
 * inside the form's.
 */
export function LeaveQuestion({ isOpen, onStay, onLeave, testID }: LeaveQuestionProps) {
  const isDialog = useLayoutAt("md");
  const { title, description, leave, stay } = uiCopy.unsaved;
  const id = testID ? `${testID}-leave` : undefined;
  const words = {
    title,
    closeLabel: uiCopy.close,
    onClose: onStay,
    testID: id,
    children: (
      <Text variant="body" tone="body">
        {description}
      </Text>
    ),
    footer: (
      <ConfirmActions
        confirmLabel={leave}
        cancelLabel={stay}
        destructive
        loading={false}
        onConfirm={onLeave}
        onClose={onStay}
        testID={id}
      />
    ),
  };
  if (Platform.OS === "web") return <SheetFrame open={isOpen} tone="ivory" {...words} />;
  if (!isOpen) return null;
  return (
    // Absolute: it covers the form it asks about, scrim and all. Not a modal view: the form is hidden from
    // a screen reader meanwhile (`isCovered`), and iOS would hide a toast over the question as well.
    <View className={cn("absolute inset-0", sheetPlace(isDialog), sheetMargin(isDialog))}>
      <SheetScrim onClose={onStay} label={uiCopy.close} testID={id} isUnread />
      <SheetPanel {...words} isDialog={isDialog} size="auto" tone="ivory" />
    </View>
  );
}
