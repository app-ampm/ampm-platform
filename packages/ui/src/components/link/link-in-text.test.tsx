import { Linking } from "react-native";

import { classes, fireEvent, renderWithProviders, screen } from "../../test/render";
import { Text } from "../text";
import { LinkInText } from "./link-in-text";

jest.mock("expo-router", () => ({
  Link: ({ children }: { readonly children: React.ReactNode }) => children,
}));

describe("LinkInText", () => {
  it("is words of its sentence, not a box that stands above them", async () => {
    await renderWithProviders(
      <Text testID="sentence">
        By paying you accept the{" "}
        <LinkInText href="https://example.com/terms" external textVariant="bodySmall">
          terms
        </LinkInText>
        .
      </Text>,
    );
    const link = screen.getByRole("link", { name: "terms" });
    expect(link.type).toBe("Text");
    expect(classes(link.props.className)).toEqual(
      expect.arrayContaining(["underline", "text-primary"]),
    );
    expect(screen.getByTestId("sentence")).toHaveTextContent("By paying you accept the terms.");
  });

  it("opens the browser, and says that it does", async () => {
    const openURL = jest.spyOn(Linking, "openURL").mockResolvedValue(undefined);
    await renderWithProviders(
      <LinkInText href="https://example.com/terms" external>
        terms
      </LinkInText>,
    );
    const link = screen.getByRole("link", { name: "terms" });
    expect(link).toHaveProp("accessibilityHint", "Opens in your browser");
    await fireEvent.press(link);
    expect(openURL).toHaveBeenCalledWith("https://example.com/terms");
    openURL.mockRestore();
  });

  it("opens a page of the app", async () => {
    await renderWithProviders(<LinkInText href="/help">help</LinkInText>);
    expect(screen.getByRole("link", { name: "help" })).toBeOnTheScreen();
  });
});
