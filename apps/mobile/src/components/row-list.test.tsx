import { Text } from "react-native";

import { renderWithProviders, screen } from "../test/render";
import { RowList } from "./row-list";

it("makes an item of each row, and none of a row that isn't there", async () => {
  await renderWithProviders(
    <RowList>
      {["Marigold Lane", "Lumen and Lace"].map((name) => (
        <Text key={name} accessibilityRole="link">
          {name}
        </Text>
      ))}
      {null}
    </RowList>,
  );
  const row = screen.getByRole("link", { name: "Lumen and Lace" }).parent;
  expect(row?.props.role).toBe("listitem");
  expect(row?.parent?.props.role).toBe("list");
  expect(row?.parent?.children).toHaveLength(2);
});
