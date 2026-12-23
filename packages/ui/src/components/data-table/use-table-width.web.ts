import type { TableWidth } from "./use-table-width";

const NOT_MEASURED: TableWidth = { width: undefined, onLayout: undefined };

/** A browser gives the table's lines their width itself (`min-w-full`, and the growing cell's `w-0`). */
export const useTableWidth = (): TableWidth => NOT_MEASURED;
