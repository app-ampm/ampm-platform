import { act, fireEvent, screen } from "../../test/render";
import { profileEditorFetch } from "./hotel-profile.test-utils";
import { HotelProfileScreen } from "./hotel-profile-screen";
import { HOTEL_ID, renderWithApi } from "./hotels-admin.test-utils";

jest.mock("expo-router", () => ({
  useRouter: () => ({}),
  useIsFocused: () => true,
  usePreventRemove: () => () => undefined,
}));

/** A window that can be resized: every component that reads its width draws again. */
const mockWindow = { width: 390, listeners: new Set<() => void>() };
jest.mock("react-native/Libraries/Utilities/useWindowDimensions", () => {
  const react = jest.requireActual<{
    useSyncExternalStore: <T>(subscribe: (notify: () => void) => () => void, read: () => T) => T;
  }>("react");
  const subscribe = (notify: () => void) => {
    mockWindow.listeners.add(notify);
    return () => mockWindow.listeners.delete(notify);
  };
  return {
    __esModule: true,
    default: () => {
      const width = react.useSyncExternalStore(subscribe, () => mockWindow.width);
      return { width, height: 900, scale: 2, fontScale: 1 };
    },
  };
});

async function resizeTo(width: number): Promise<void> {
  await act(() => {
    mockWindow.width = width;
    mockWindow.listeners.forEach((listener) => listener());
  });
}

describe("HotelProfileScreen in a window that changes size", () => {
  beforeEach(() => {
    mockWindow.width = 390;
  });

  it.each([
    ["a new hotel", undefined],
    ["one in the catalogue", HOTEL_ID],
  ])("keeps what is typed about %s when it crosses 768 and 1024, both ways", async (_, hotelId) => {
    await renderWithApi(<HotelProfileScreen hotelId={hotelId} />, profileEditorFetch({}));
    await fireEvent.changeText(await screen.findByTestId("hotel-brand"), "Example Collection");
    // The line beside Save has room from a tablet up; a phone gives the whole foot to the button.
    expect(screen.queryByTestId("hotel-form-status")).toBeNull();
    for (const width of [800, 1440, 800, 390]) {
      await resizeTo(width);
      expect(screen.getByTestId("hotel-brand")).toHaveDisplayValue("Example Collection");
    }
    await resizeTo(1440);
    expect(screen.getByTestId("hotel-form-status")).toHaveTextContent("Not saved yet");
  });
});
