import GalleryRoute from "../app/gallery";
import { renderWithProviders, screen } from "../test/render";
import { NOT_FOUND_COPY } from "./not-found-screen";

jest.mock("./trial-screens", () => ({ showsTrialScreens: () => false }));
jest.mock("expo-router", () => ({
  useRouter: () => ({ back: jest.fn(), replace: jest.fn() }),
  useCanGoBack: () => false,
}));

it("shows the not-found page at the component gallery's address in a production build (D-247)", async () => {
  await renderWithProviders(<GalleryRoute />);
  expect(screen.getByRole("header", { name: NOT_FOUND_COPY.title })).toBeOnTheScreen();
});
