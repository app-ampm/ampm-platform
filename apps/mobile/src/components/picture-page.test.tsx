import { Text } from "react-native";
import { SafeAreaInsetsContext } from "react-native-safe-area-context";

import { renderWithProviders, screen } from "../test/render";
import { PicturePage, type PicturePageProps } from "./picture-page";

/** The page on a phone with a 59 status bar and a 34 home indicator. */
async function show(props: Partial<PicturePageProps> = {}) {
  await renderWithProviders(
    <SafeAreaInsetsContext.Provider value={{ top: 59, bottom: 34, left: 0, right: 0 }}>
      <PicturePage sheet="paper" picture={<Text>Picture</Text>} testID="page" {...props}>
        <Text>Words</Text>
      </PicturePage>
    </SafeAreaInsetsContext.Provider>,
  );
}

const classOf = (element: { props: { className?: unknown } } | null) =>
  String(element?.props.className ?? "");

describe("PicturePage", () => {
  it("draws the picture, the controls over it and the words on the sheet", async () => {
    await show({ controls: <Text>Back</Text> });
    expect(screen.getByTestId("page")).toBeOnTheScreen();
    for (const text of ["Picture", "Back", "Words"])
      expect(screen.getByText(text)).toBeOnTheScreen();
  });

  it("runs the picture up under the status bar, and stands the controls below it", async () => {
    await show({ controls: <Text>Back</Text> });
    expect(screen.getByText("Picture").parent?.props.style).toMatchObject({ paddingTop: 59 });
  });

  it("leaves the words on the page, or gives them the ivory sheet", async () => {
    await show();
    expect(classOf(screen.getByText("Words").parent)).not.toContain("on-paper");
    await screen.unmount();
    await show({ sheet: "ivory" });
    expect(classOf(screen.getByText("Words").parent)).toContain("on-paper");
  });

  it("gives the words the colour of a function (App-Function)", async () => {
    await show({ sheet: "sangeet" });
    expect(classOf(screen.getByText("Words").parent)).toContain("on-sangeet");
  });

  it("is as tall as the page asks", async () => {
    await show({ controls: <Text>Back</Text> });
    expect(classOf(screen.getByText("Back").parent)).toContain("h-72");
    await screen.unmount();
    await show({ controls: <Text>Back</Text>, height: "lg" });
    expect(classOf(screen.getByText("Back").parent)).toContain("h-80");
  });

  it("keeps the last words clear of the home indicator, unless a bar already does", async () => {
    const foot = () => {
      const children = screen.getByText("Words").parent?.children ?? [];
      const last = children.at(-1);
      return typeof last === "string" ? undefined : last?.props.style;
    };
    await show();
    expect(foot()).toMatchObject({ paddingBottom: 34 });
    await screen.unmount();
    await show({ footer: <Text>Price</Text> });
    expect(screen.getByText("Price")).toBeOnTheScreen();
    expect(foot()).toBeUndefined();
  });

  it("gives room to the app's tab bar", async () => {
    await show({ tabBar: <Text>Tab bar</Text> });
    expect(screen.getByText("Tab bar")).toBeOnTheScreen();
    // The sheet's own room, so its colour runs on under the bar.
    expect(classOf(screen.getByText("Words").parent)).toContain("pb-28");
  });
});
