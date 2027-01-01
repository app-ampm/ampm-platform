import { Text } from "react-native";

import { fireEvent, renderWithProviders, screen, within } from "../../test/render";
import { Button } from "../button";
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

describe("DataTable", () => {
  it("renders the headers and every cell value", async () => {
    await renderWithProviders(
      <DataTable columns={COLUMNS} rows={ROWS} keyExtractor={(row) => row.id} testID="table" />,
    );
    expect(screen.getByText("Name")).toBeOnTheScreen();
    expect(screen.getByText("Count")).toBeOnTheScreen();
    expect(screen.getByText("Alpha")).toBeOnTheScreen();
    expect(screen.getByText("7")).toBeOnTheScreen();
  });

  // A phone keeps the first size it ever gave a cell, which before the place is measured is that of the cell's own
  // words: each row then had widths of its own. So every cell is told its width.
  it.each([
    ["not measured yet", undefined, { name: 140, count: 90 }],
    ["as wide as the least they need", 230, { name: 140, count: 90 }],
    ["between that and what they ask for", 255, { name: 140, count: 115 }],
    ["wider, where the growing one takes the rest", 400, { name: 260, count: 140 }],
  ])("gives the header and every row the same widths: %s", async (_as, room, widths) => {
    const [name, count] = COLUMNS as [DataTableColumn<Row>, DataTableColumn<Row>];
    await renderWithProviders(
      <DataTable
        columns={[
          { ...name, grow: true },
          { ...count, minWidth: 90 },
        ]}
        rows={ROWS}
        keyExtractor={(row) => row.id}
        testID="table"
      />,
    );
    if (room) {
      await fireEvent(screen.getByTestId("table"), "layout", {
        nativeEvent: { layout: { width: room, height: 90 } },
      });
    }
    const cellOf = (words: string) => screen.getByText(words).parent;
    for (const words of ["Name", "Alpha", "Beta"]) {
      expect(cellOf(words)).toHaveStyle({ width: widths.name });
    }
    for (const words of ["Count", "3", "7"]) {
      expect(cellOf(words)).toHaveStyle({ width: widths.count });
    }
  });

  it("keeps the whole width of a column that holds a button, which stands beside its row", async () => {
    const [name, count] = COLUMNS as [DataTableColumn<Row>, DataTableColumn<Row>];
    await renderWithProviders(
      <DataTable
        columns={[name, { ...count, minWidth: 90, holdsControl: () => true }]}
        rows={ROWS}
        keyExtractor={(row) => row.id}
      />,
    );
    expect(screen.getByText("Count").parent).toHaveStyle({ width: 140 });
  });

  it("calls onRowPress with the row when a row is pressed", async () => {
    const onRowPress = jest.fn();
    await renderWithProviders(
      <DataTable
        columns={COLUMNS}
        rows={ROWS}
        keyExtractor={(row) => row.id}
        onRowPress={onRowPress}
        rowAccessibilityLabel={(row) => row.name}
      />,
    );
    await fireEvent.press(screen.getByLabelText("Beta"));
    expect(onRowPress).toHaveBeenCalledWith(ROWS[1]);
  });

  it("changes a row that opens something as the pointer passes, and rings it inside its edges", async () => {
    await renderWithProviders(
      <DataTable
        columns={COLUMNS}
        rows={ROWS}
        keyExtractor={(row) => row.id}
        onRowPress={jest.fn()}
        rowAccessibilityLabel={(row) => row.name}
      />,
    );
    const row = screen.getByLabelText("Beta");
    expect(classesOf(row)).toEqual(
      expect.arrayContaining(["web:hover:bg-primary/5", "active:bg-primary/8"]),
    );
    // The table scrolls sideways, so a ring outside the row would be cut off at both ends.
    const body = screen.getByText("Beta").parent?.parent;
    expect(classesOf(body)).toContain("web:group-focus-visible:shadow-halo-inside");
  });

  it.each([1024, 390])(
    "keeps a cell's own button beside the row's press, never in it, at %i wide",
    async (width) => {
      mockWindow.width = width;
      const onRowPress = jest.fn();
      const onTake = jest.fn();
      const [name] = COLUMNS as [DataTableColumn<Row>, DataTableColumn<Row>];
      const take: DataTableColumn<Row> = {
        key: "with",
        header: "With",
        holdsControl: ({ id }) => id === "a",
        render: ({ id }) =>
          id === "a" ? <Button onPress={onTake}>Take it</Button> : <Text>Ritu</Text>,
      };
      await renderWithProviders(
        <DataTable
          columns={[name, take]}
          rows={ROWS}
          keyExtractor={(row) => row.id}
          onRowPress={onRowPress}
          rowAccessibilityLabel={(row) => row.name}
        />,
      );
      const inRow = within(screen.getByRole("button", { name: "Alpha" }));
      expect(inRow.queryByText("Take it")).toBeNull();
      expect(
        within(screen.getByRole("button", { name: "Beta" })).getByText("Ritu"),
      ).toBeOnTheScreen();
      await fireEvent.press(screen.getByRole("button", { name: "Take it" }));
      expect(onTake).toHaveBeenCalledTimes(1);
      expect(onRowPress).not.toHaveBeenCalled();
    },
  );

  describe("in a place of its own width, whatever the window's", () => {
    const TIGHT = COLUMNS.map((column) => ({ ...column, minWidth: 100 }));
    const show = (stackBelow?: false) =>
      renderWithProviders(
        <DataTable
          columns={TIGHT}
          rows={ROWS}
          keyExtractor={(row) => row.id}
          stackBelow={stackBelow}
          testID="table"
        />,
      );
    const give = (width: number) =>
      fireEvent(screen.getByTestId("table"), "layout", {
        nativeEvent: { layout: { width, height: 90 } },
      });
    const linesOf = () => screen.getByText("Name").parent?.parent?.parent;

    it.each([
      ["more than the columns ask for", 900],
      ["less than that, and enough", 220],
    ])("is as wide as the place: %s", async (_as, room) => {
      await show();
      await give(room);
      expect(linesOf()).toHaveStyle({ width: room });
      expect(screen.queryByTestId("data-table-stacked")).toBeNull();
    });

    it("shows its rows as blocks where the columns don't fit, and as a table again once they do", async () => {
      await show();
      await give(199);
      expect(screen.getByTestId("data-table-stacked")).toBeOnTheScreen();
      expect(screen.getByText("7")).toBeOnTheScreen();
      await give(200);
      expect(screen.queryByTestId("data-table-stacked")).toBeNull();
      expect(screen.getByText("Name")).toBeOnTheScreen();
    });

    it("stays as it is while its page lies behind another, where a browser says it is 0 wide", async () => {
      await show();
      await give(900);
      await give(0);
      expect(linesOf()).toHaveStyle({ width: 900 });
    });

    it("scrolls sideways where it was told to keep its columns", async () => {
      await show(false);
      await give(150);
      expect(linesOf()).toHaveStyle({ width: 200 });
    });
  });

  it("is not a button without onRowPress", async () => {
    await renderWithProviders(
      <DataTable columns={COLUMNS} rows={ROWS} keyExtractor={(row) => row.id} />,
    );
    expect(screen.queryByRole("button")).toBeNull();
  });

  it("leaves a row with nothing to open alone: a total under the rows that do", async () => {
    const open = jest.fn();
    await renderWithProviders(
      <DataTable
        columns={COLUMNS}
        rows={ROWS}
        keyExtractor={(row) => row.id}
        rowLink={(row) => (row.id === "a" ? { onPress: () => open(row.id) } : undefined)}
        rowAccessibilityLabel={(row) => row.name}
      />,
    );
    await fireEvent.press(screen.getByRole("button", { name: "Alpha" }));
    expect(open).toHaveBeenCalledWith("a");
    expect(screen.queryByRole("button", { name: "Beta" })).toBeNull();
  });

  it.each([1024, 390])("marks a column of AMPM's own figures, %i wide", async (width) => {
    mockWindow.width = width;
    const [name, count] = COLUMNS as [DataTableColumn<Row>, DataTableColumn<Row>];
    await renderWithProviders(
      <DataTable
        columns={[name, { ...count, header: "Our cost", internal: true }]}
        rows={ROWS.slice(0, 1)}
        keyExtractor={(row) => row.id}
      />,
    );
    expect(screen.getByLabelText("Our cost, only the team sees this")).toBeOnTheScreen();
  });

  it("marks the open row with a bar and a tint, and says it is the current one", async () => {
    await renderWithProviders(
      <DataTable
        columns={COLUMNS}
        rows={ROWS}
        keyExtractor={(row) => row.id}
        onRowPress={jest.fn()}
        rowAccessibilityLabel={(row) => row.name}
        selectedKey="b"
      />,
    );
    const open = screen.getByRole("button", { name: "Beta" });
    expect(open).toHaveProp("aria-current", "true");
    expect(open).toBeSelected();
    expect(screen.getByRole("button", { name: "Alpha" })).not.toHaveProp("aria-current");
    expect(screen.getAllByTestId("data-table-selected-mark")).toHaveLength(1);
  });

  it("stacks each row on a phone: its name, then every other column as label and value", async () => {
    mockWindow.width = 390;
    const onRowPress = jest.fn();
    await renderWithProviders(
      <DataTable
        columns={COLUMNS}
        rows={ROWS}
        keyExtractor={(row) => row.id}
        onRowPress={onRowPress}
        rowAccessibilityLabel={(row) => row.name}
      />,
    );
    expect(screen.getByTestId("data-table-stacked")).toBeOnTheScreen();
    // No header row: the lead column's own header is not repeated, the others label their values.
    expect(screen.queryByText("Name")).toBeNull();
    expect(screen.getAllByText("Count")).toHaveLength(2);
    expect(screen.getByText("Alpha")).toBeOnTheScreen();
    expect(screen.getByText("7")).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole("button", { name: "Beta" }));
    expect(onRowPress).toHaveBeenCalledWith(ROWS[1]);
  });

  it("keeps the columns on a phone when the table opts out (two narrow columns that fit)", async () => {
    mockWindow.width = 390;
    await renderWithProviders(
      <DataTable columns={COLUMNS} rows={ROWS} keyExtractor={(row) => row.id} stackBelow={false} />,
    );
    expect(screen.queryByTestId("data-table-stacked")).toBeNull();
    expect(screen.getByText("Name")).toBeOnTheScreen();
  });
});
