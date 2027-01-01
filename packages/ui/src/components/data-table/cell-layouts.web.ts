import type { cellLayouts as onAPhone } from "./cell-layouts";
import { askedOf, leastOf } from "./column-width";

/** How much sooner the others reach the width they ask for than the growing column gets anything to spare. */
const FIRST = 1000;

/**
 * The same widths as on a phone (`columnWidths`), left to the browser, which needs no measuring: a column begins at its
 * least and grows to what it asks for, the growing one last. It is a layout number, so it goes through `style`.
 */
export const cellLayouts: typeof onAPhone = (columns) =>
  columns.map((column) => {
    const least = leastOf(column);
    const width = askedOf(column);
    if (column.grow) return { flexBasis: least, flexGrow: 1 };
    if (least === width) return { width };
    return { flexBasis: least, flexGrow: (width - least) * FIRST, maxWidth: width };
  });
