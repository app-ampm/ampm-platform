import type { ReactNode } from "react";
import { Modal, View } from "react-native";

import { uiCopy } from "../../copy";
import { useReducedMotion } from "../../hooks/use-reduced-motion";
import { dialogName } from "../sheet/dialog-name";
import { useSheetPage } from "../sheet/sheet-page";
import { SheetScrim } from "../sheet/sheet-scrim";
import { WindowStackContext } from "../sheet/window-stack";
import { ToastLayer } from "../toast";

export interface DrawerProps {
  readonly open: boolean;
  readonly onClose: () => void;
  /** What a screen reader calls it. */
  readonly title: string;
  /** What stands down the left, the window's full height: it brings its own colour, width and close button. */
  readonly children: ReactNode;
  /** What a screen reader hears for the scrim; defaults to "Close". */
  readonly closeLabel?: string | undefined;
  readonly testID?: string | undefined;
}

/**
 * Something tall opened over the page from the left: the whole menu, from its folded rail. As with
 * `Sheet`, focus stays inside while it is open, and the scrim, Escape and Android's back all close it, and so
 * does another page that comes in front.
 *
 *   <Drawer open={isOpen} onClose={close} title="Menu" testID="menu">
 *     <NavRail items={areas} activeKey="home" onSelect={go} onToggleCollapsed={close} />
 *   </Drawer>
 */
export function Drawer({
  open,
  onClose,
  title,
  children,
  closeLabel = uiCopy.close,
  testID,
}: DrawerProps) {
  const reducedMotion = useReducedMotion();
  const { isShown, onDismiss, onWindowOver } = useSheetPage({ open, onCovered: onClose });
  return (
    <Modal
      visible={isShown}
      transparent
      animationType={reducedMotion ? "none" : "fade"}
      onRequestClose={onClose}
      onDismiss={onDismiss}
      {...dialogName(title)}
      statusBarTranslucent
      testID={testID}
    >
      <View className="flex-1">
        <SheetScrim onClose={onClose} label={closeLabel} testID={testID} />
        {/* What VoiceOver reads, the messages with the panel; the scrim beside it is skipped. */}
        <View className="flex-1 flex-row" pointerEvents="box-none" accessibilityViewIsModal>
          <View testID={testID ? `${testID}-panel` : undefined}>
            <WindowStackContext value={onWindowOver}>{children}</WindowStackContext>
          </View>
          <ToastLayer isOpen={isShown} />
        </View>
      </View>
    </Modal>
  );
}
