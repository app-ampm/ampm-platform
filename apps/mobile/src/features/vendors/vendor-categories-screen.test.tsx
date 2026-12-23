import { fireEvent, screen } from "../../test/render";
import { VendorCategoriesScreen } from "./vendor-categories-screen";
import {
  CATEGORIES,
  failure,
  PHOTOGRAPHY_ID,
  renderWithApi,
  vendorsApi,
  weddingsMe,
  written,
} from "./vendors.test-utils";

jest.mock("expo-router", () => ({
  useRouter: () => ({
    push: jest.fn(),
    back: jest.fn(),
    replace: jest.fn(),
    canGoBack: () => true,
  }),
}));

const press = async (testID: string) => fireEvent.press(await screen.findByTestId(testID));

describe("VendorCategoriesScreen", () => {
  it("renames one, saying who gets the new name, and can retire it", async () => {
    const api = vendorsApi(weddingsMe(["VC"]));
    await renderWithApi(<VendorCategoriesScreen />, api.fetch);
    await press("vendor-category-photography");
    expect(
      await screen.findByText("1 vendor with the old name gets the new one"),
    ).toBeOnTheScreen();
    await fireEvent.changeText(screen.getByTestId("vendor-category-name"), "Photographers");
    await press("vendor-category-active");
    await press("vendor-category-save");
    expect(await screen.findByText("Photography is saved")).toBeOnTheScreen();
    expect(written(api)).toEqual([
      expect.objectContaining({
        method: "PATCH",
        path: `${CATEGORIES}/${PHOTOGRAPHY_ID}`,
        body: { name: "Photographers", isActive: false },
      }),
    ]);
  });

  it("adds one, once it has a name", async () => {
    const api = vendorsApi(weddingsMe(["VC"]));
    await renderWithApi(<VendorCategoriesScreen />, api.fetch);
    await press("vendor-category-add");
    await press("vendor-category-save");
    expect(await screen.findByText("Give it a name of 2 to 80 letters")).toBeOnTheScreen();
    await fireEvent.changeText(screen.getByTestId("vendor-category-name"), "Hair and make-up");
    await press("vendor-category-save");
    expect(await screen.findByText(/is added$/)).toBeOnTheScreen();
    expect(written(api)[0]).toMatchObject({ path: CATEGORIES, body: { name: "Hair and make-up" } });
  });

  it("keeps the sheet open with the server's words when one has that name", async () => {
    const refusal = "There is a Catering already";
    const api = vendorsApi(weddingsMe(["VC"]), {
      [`${CATEGORIES}/${PHOTOGRAPHY_ID}`]: () => failure("conflict", 409, refusal),
    });
    await renderWithApi(<VendorCategoriesScreen />, api.fetch);
    await press("vendor-category-photography");
    await fireEvent.changeText(await screen.findByTestId("vendor-category-name"), "Catering");
    await press("vendor-category-save");
    expect(await screen.findByText(refusal)).toBeOnTheScreen();
    expect(screen.getByTestId("vendor-category-sheet")).toBeOnTheScreen();
  });

  it("only names them for who may not change them", async () => {
    await renderWithApi(<VendorCategoriesScreen />, vendorsApi(weddingsMe(["SM"])).fetch);
    expect(await screen.findByText("Photography")).toBeOnTheScreen();
    expect(screen.queryByTestId("vendor-category-add")).toBeNull();
  });
});
