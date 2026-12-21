import { variants } from "../../lib/variants";
import { internalPanelStyles } from "../glass-panel/glass-panel.styles";

/**
 * The internal-only panel (cost and margin, internal notes): a dashed edge on its own fill, on night or
 * on paper, radius 22, its header 8 above the content.
 */
export const internalPanelBoxStyles = variants([
  "flex flex-col gap-2 rounded-lg px-4 py-3.5 md:px-5",
  internalPanelStyles,
]);
