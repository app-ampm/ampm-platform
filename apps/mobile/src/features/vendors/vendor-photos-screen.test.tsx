import { pickFile } from "@ampm/ui";
import type * as UiModule from "@ampm/ui";

import { fireEvent, screen, waitFor } from "../../test/render";
import { VendorPhotosScreen } from "./vendor-photos-screen";
import {
  FRAMES,
  FRAMES_ID,
  ok,
  PICTURE_ID,
  pictureFixture,
  renderWithApi,
  vendorsApi,
  WAITING_ID,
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
jest.mock("@ampm/ui", () => ({
  ...jest.requireActual<typeof UiModule>("@ampm/ui"),
  pickFile: jest.fn(),
}));
jest.mock("react-native/Libraries/Utilities/useWindowDimensions", () => ({
  __esModule: true,
  default: () => ({ width: 1280, height: 900, scale: 2, fontScale: 1 }),
}));

const PORTFOLIO = `${FRAMES}/portfolio`;
const NEW_ID = "018f0000-0000-7000-8000-0000000f0099";
const page = <VendorPhotosScreen vendorId={FRAMES_ID} />;
const press = async (testID: string) => fireEvent.press(await screen.findByTestId(testID));

describe("VendorPhotosScreen", () => {
  it("says who sees each and whether AMPM may use it", async () => {
    await renderWithApi(page, vendorsApi(weddingsMe(["VC"])).fetch);
    expect(await screen.findByTestId(`media-tile-${PICTURE_ID}`)).toBeOnTheScreen();
    expect(screen.getByText("Clients")).toBeOnTheScreen();
    expect(screen.getByText("Needs consent")).toBeOnTheScreen();
  });

  it("adds one under the vendor's own address, and never offers everyone", async () => {
    jest.mocked(pickFile).mockResolvedValueOnce({
      file: new Blob(["picture"], { type: "image/jpeg" }),
      mimeType: "image/jpeg",
      sizeBytes: 2_048,
      name: "stage.jpg",
    });
    const added = pictureFixture({ id: NEW_ID, caption: null, thumbnailUrl: null });
    const api = vendorsApi(weddingsMe(["VC"]), {
      [PORTFOLIO]: (init) =>
        ok(init?.method === "POST" ? added : { items: [pictureFixture()], nextCursor: null }),
      [`${PORTFOLIO}/${NEW_ID}/upload`]: () => ok(added),
    });
    await renderWithApi(page, api.fetch);
    await press("media-add");
    expect(await screen.findByText("Demos")).toBeOnTheScreen();
    expect(screen.queryByText("Everyone")).toBeNull();
    await press("media-add-choose");
    await screen.findByText("stage.jpg, a photo");
    await press("media-add-submit");
    await waitFor(() => expect(written(api)).toHaveLength(2));
    expect(written(api)[0]).toMatchObject({
      path: PORTFOLIO,
      body: { kind: "image", visibility: "internal", rightsStatus: "consent_required" },
    });
    expect(written(api)[1]?.path).toBe(`${PORTFOLIO}/${NEW_ID}/upload`);
  });

  it("removes one only after asking", async () => {
    const api = vendorsApi(weddingsMe(["VC"]));
    await renderWithApi(page, api.fetch);
    await fireEvent.press(await screen.findByLabelText(/^Remove Pheras at sunset/));
    expect(
      await screen.findByText("It leaves Monsoon Frames, and families no longer see it."),
    ).toBeOnTheScreen();
    expect(written(api)).toEqual([]);
    await fireEvent.press(screen.getByText("Remove photo"));
    expect(await screen.findByText("Pheras at sunset was removed")).toBeOnTheScreen();
    expect(written(api)[0]).toMatchObject({
      method: "DELETE",
      path: `${PORTFOLIO}/${PICTURE_ID}`,
    });
  });

  it("is only looked at by a Project Manager", async () => {
    await renderWithApi(page, vendorsApi(weddingsMe(["PM"])).fetch);
    expect(await screen.findByTestId(`media-tile-${WAITING_ID}`)).toBeOnTheScreen();
    expect(screen.queryByTestId("media-add")).toBeNull();
    expect(screen.queryByLabelText(/^Remove/)).toBeNull();
  });

  it("asks the server for none when the person may not read them", async () => {
    const api = vendorsApi(weddingsMe(["SM"]));
    await renderWithApi(page, api.fetch);
    expect(await screen.findByTestId("vendor-photos-closed")).toBeOnTheScreen();
    expect(api.sent.map(({ path }) => path)).not.toContain(PORTFOLIO);
  });

  it("says a drawing stands in while there are none", async () => {
    const none = { items: [], nextCursor: null };
    await renderWithApi(
      page,
      vendorsApi(weddingsMe(["VC"]), { [PORTFOLIO]: () => ok(none) }).fetch,
    );
    expect(await screen.findByText("No photos yet")).toBeOnTheScreen();
  });
});
