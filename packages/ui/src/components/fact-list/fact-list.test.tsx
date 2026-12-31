import { classes, renderWithProviders, screen } from "../../test/render";
import { FactList } from "./fact-list";

describe("FactList", () => {
  it("reads each fact as one element: the label, the title and the detail", async () => {
    await renderWithProviders(
      <FactList
        items={[
          { key: "now", label: "Now", title: "They hold it for you", detail: "80 rooms" },
          { key: "then", label: "Then", title: "We start planning" },
        ]}
      />,
    );
    expect(screen.getByLabelText("Now, They hold it for you, 80 rooms")).toBeOnTheScreen();
    expect(screen.getByLabelText("Then, We start planning")).toBeOnTheScreen();
  });

  it("rules every fact off from the one before it, the first too", async () => {
    await renderWithProviders(
      <FactList
        items={[
          { key: "a", label: "A", title: "One" },
          { key: "b", label: "B", title: "Two" },
        ]}
      />,
    );
    expect(classes(screen.getByLabelText("A, One").props.className)).toContain("border-t");
    expect(classes(screen.getByLabelText("B, Two").props.className)).toContain("border-t");
  });
});
