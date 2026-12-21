import { act, renderWithProviders, screen } from "@/test/render";

import { StartLoading } from "./start-loading";

describe("StartLoading", () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  it("shows nothing for a moment, then says the app is opening", async () => {
    await renderWithProviders(<StartLoading />);
    expect(screen.queryByTestId("start-loading")).toBeNull();
    await act(async () => {
      jest.advanceTimersByTime(700);
    });
    expect(screen.getByText("Opening AMPM…")).toBeOnTheScreen();
  });
});
