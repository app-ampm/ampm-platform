import { Text } from "react-native";

import { renderOnWeb } from "../test/web";
import { useBreakpoint } from "./use-breakpoint";

function Layout() {
  return <Text>{useBreakpoint().breakpoint}</Text>;
}

describe("useBreakpoint in a browser", () => {
  afterEach(() => jest.restoreAllMocks());

  it("goes by the width of a low window, as the page's own classes do", async () => {
    const page = document.documentElement;
    jest.spyOn(page, "clientWidth", "get").mockReturnValue(1280);
    jest.spyOn(page, "clientHeight", "get").mockReturnValue(420);
    window.dispatchEvent(new Event("resize"));
    const { container } = await renderOnWeb(<Layout />);
    expect(container.textContent).toBe("xl");
  });
});
