import type { ViewProps } from "react-native";

import type { GlassRecipeName } from "./glass-panel.styles";

export interface GlassPanelProps extends ViewProps {
  /** base for a night card, peacock for what is settled, gold for what needs you. */
  readonly recipe?: GlassRecipeName | undefined;
  /** Radius and padding come in here (`p-6`); the default radius is a night card's. */
  readonly className?: string;
}
