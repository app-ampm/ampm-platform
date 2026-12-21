import { Pressable } from "react-native";

export interface SheetScrimProps {
  readonly onClose: () => void;
  readonly label: string;
  /** The panel's test id; the scrim's own ends in `-scrim`. */
  readonly testID: string | undefined;
}

/** The midnight 70% behind a panel over the page: pressing it closes the panel. Sheet and Drawer share it. */
export function SheetScrim({ onClose, label, testID }: SheetScrimProps) {
  return (
    <Pressable
      // Absolute: the scrim fills the screen behind the panel.
      className="absolute inset-0 bg-overlay/70"
      onPress={onClose}
      accessibilityRole="button"
      accessibilityLabel={label}
      testID={testID ? `${testID}-scrim` : undefined}
    />
  );
}
