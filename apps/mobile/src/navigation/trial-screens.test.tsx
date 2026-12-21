import FieldNotesRoute from "../app/field-notes";
import GalleryRoute from "../app/gallery";
import { renderWithProviders, screen } from "../test/render";
import { NOT_FOUND_COPY } from "./not-found-screen";

jest.mock("./trial-screens", () => ({ showsTrialScreens: () => false }));
jest.mock("expo-router", () => ({
  useRouter: () => ({ back: jest.fn(), replace: jest.fn() }),
  useCanGoBack: () => false,
}));

describe("the development trials in a production build (D-247)", () => {
  it.each([
    ["the component gallery", GalleryRoute],
    ["the field notes", FieldNotesRoute],
  ])("shows the not-found page at the address of %s", async (_name, Route) => {
    await renderWithProviders(<Route />);
    expect(screen.getByRole("header", { name: NOT_FOUND_COPY.title })).toBeOnTheScreen();
  });
});
