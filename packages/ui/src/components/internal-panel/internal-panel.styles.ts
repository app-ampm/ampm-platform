import { variants } from "../../lib/variants";
import { internalPanelStyles } from "../../lib/surface-styles";

/**
 * The internal-only panel (cost and margin, internal notes): a dashed edge on its own fill, on night or
 * on paper, radius 22, its header 8 above the content. Standing on a page of its own it has neither edge
 * nor fill, and the header alone says who sees it.
 */
export const internalPanelBoxStyles = variants("flex flex-col gap-2", {
  variants: {
    look: {
      box: ["rounded-lg px-4 py-3.5 md:px-5", internalPanelStyles],
      page: "",
    },
  },
  defaultVariants: { look: "box" },
});
