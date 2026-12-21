import type { ReactNode } from "react";
import { Text } from "react-native";

import { allStories } from "../stories";
import { classes, fireEvent, renderWithProviders, screen, within } from "../test/render";
import { Gallery } from "./gallery";

// The Link stories render Expo Router links; the gallery test has no navigation container.
jest.mock("expo-router", () => ({
  Link: ({ children }: { children: ReactNode }) => children,
}));

describe("Gallery", () => {
  it("renders every story module on the Festival Night screen", async () => {
    await renderWithProviders(<Gallery />);
    expect(screen.getByTestId("gallery")).toBeOnTheScreen();
    expect(screen.getByRole("header", { name: "AMPM UI" })).toBeOnTheScreen();
    expect(screen.getByText("Festival Night")).toBeOnTheScreen();
    const missing = allStories
      .map((module) => module.title)
      .filter((title) => screen.queryAllByText(title).length === 0);
    expect(missing).toEqual([]);
  });

  it("shows the breakpoint and offers no scheme switch (dark only)", async () => {
    await renderWithProviders(<Gallery />);
    expect(screen.getByText(/^(base|md|lg|xl), \d+ px$/)).toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: /^(light|dark)$/i })).toBeNull();
  });

  // Every part has to read on both cards with the same classes, so the catalogue shows both.
  it("draws every section on night, or on paper once switched", async () => {
    await renderWithProviders(<Gallery />);
    const section = () => classes(screen.getByTestId("gallery-section-Card").props.className);
    expect(section()).toContain("on-night");
    await fireEvent.press(screen.getByRole("tab", { name: "On paper" }));
    expect(section()).toContain("on-paper");
  });

  it("pins the app's shortcuts in Screen's footer, clear of the home indicator", async () => {
    await renderWithProviders(<Gallery footer={<Text>Account</Text>} />);
    expect(within(screen.getByTestId("gallery-footer")).getByText("Account")).toBeOnTheScreen();
  });
});
