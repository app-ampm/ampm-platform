import { Text } from "react-native";

import { renderWithProviders, screen } from "../../test/render";
import { DataTable, type DataTableColumn } from "./data-table";

interface Row {
  readonly id: string;
  readonly name: string;
  readonly count: number;
}

/** The window's width picks the layout: the columns side by side from 768, stacked rows below. */
const mockWindow = { width: 1024 };
jest.mock("react-native/Libraries/Utilities/useWindowDimensions", () => ({
  __esModule: true,
  default: () => ({ width: mockWindow.width, height: 900, scale: 2, fontScale: 1 }),
}));

beforeEach(() => {
  mockWindow.width = 1024;
});

const ROWS: Row[] = [
  { id: "a", name: "Alpha", count: 3 },
  { id: "b", name: "Beta", count: 7 },
];

const COLUMNS: DataTableColumn<Row>[] = [
  { key: "name", header: "Name", render: (row) => <Text>{row.name}</Text> },
  {
    key: "count",
    header: "Count",
    align: "end",
    render: (row) => <Text>{String(row.count)}</Text>,
  },
];

/** The classes on an element, as NativeWind is handed them. */
const classesOf = (element: { readonly props: Record<string, unknown> } | null | undefined) =>
  String(element?.props["className"] ?? "").split(" ");

describe("a DataTable's edges", () => {
  // The words of a table stood 14 in from the title over it, or 14 before it where a page had pulled the table out.
  it.each([1024, 390])(
    "begins its words and rules in line with its title, at %i",
    async (width) => {
      mockWindow.width = width;
      await renderWithProviders(
        <DataTable columns={COLUMNS} rows={ROWS} keyExtractor={(row) => row.id} testID="table" />,
      );
      expect(classesOf(screen.getByTestId("table"))).toEqual(
        expect.arrayContaining(["-mx-3", "lg:-mx-3.5"]),
      );
      expect(classesOf(screen.getByText("Alpha").parent).join(" ")).toMatch(
        width === 390 ? /^$/ : /px-3 lg:px-3\.5/,
      );
      // Over the first row, and under every row but the last.
      const rules = screen.getAllByTestId("table-rule");
      expect(rules).toHaveLength(2);
      for (const rule of rules) {
        expect(classesOf(rule)).toEqual(expect.arrayContaining(["inset-x-3", "lg:inset-x-3.5"]));
      }
    },
  );

  it("keeps an outer column's words off its edge, however near the others stand", async () => {
    const close = COLUMNS.map((column) => ({ ...column, isClose: true }));
    await renderWithProviders(
      <DataTable columns={close} rows={ROWS} keyExtractor={(row) => row.id} />,
    );
    const first = classesOf(screen.getByText("Alpha").parent);
    expect(first).toEqual(expect.arrayContaining(["px-3", "pr-2"]));
    expect(first).not.toContain("pl-2");
    const last = classesOf(screen.getByText("7").parent);
    expect(last).toEqual(expect.arrayContaining(["px-3", "pl-2"]));
    expect(last).not.toContain("pr-2");
  });
});
