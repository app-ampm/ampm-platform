import type { linesWidth as onAPhone } from "./lines-width";

/** In a browser the lines are as wide as their place by themselves (`web:w-full`), and never narrower than they need. */
export const linesWidth: typeof onAPhone = (least) => ({ minWidth: least });
