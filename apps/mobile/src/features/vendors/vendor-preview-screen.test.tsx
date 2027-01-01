import { pendingFetch } from "../../test/api";
import { screen, within } from "../../test/render";
import { VendorPreviewScreen } from "./vendor-preview-screen";
import {
  clientViewFixture,
  failure,
  FRAMES,
  FRAMES_ID,
  ok,
  renderWithApi,
  vendorsApi,
  WAITING_ID,
  weddingsMe,
} from "./vendors.test-utils";

jest.mock("expo-router", () => ({
  useRouter: () => ({
    push: jest.fn(),
    back: jest.fn(),
    replace: jest.fn(),
    canGoBack: () => true,
  }),
}));

const page = <VendorPreviewScreen vendorId={FRAMES_ID} />;
const VIEW = `${FRAMES}/client-view`;

describe("VendorPreviewScreen", () => {
  it("is drawn from the family's own model alone, the first picture large and the rest under it", async () => {
    const [first] = clientViewFixture().gallery;
    const second = { ...first!, id: WAITING_ID, caption: "Garlands" };
    const api = vendorsApi(weddingsMe(["VC"]), {
      [VIEW]: () => ok(clientViewFixture({ gallery: [first!, second] })),
    });
    await renderWithApi(page, api.fetch);
    expect(await screen.findByText("This is all a family sees of them")).toBeOnTheScreen();
    expect(screen.getByText("Monsoon Frames")).toBeOnTheScreen();
    expect(screen.getByText("Quiet, natural photographs.")).toBeOnTheScreen();
    expect(screen.getByLabelText("Pheras at sunset")).toBeOnTheScreen();
    const work = within(screen.getByTestId("vendor-client-work"));
    expect(work.getByLabelText("Garlands")).toBeOnTheScreen();
    expect(work.queryByLabelText("Pheras at sunset")).toBeNull();
    // Neither the team's own record nor a private part is read for it.
    const vendorPaths = api.sent.map(({ path }) => path).filter((path) => path.startsWith(FRAMES));
    expect(new Set(vendorPaths)).toEqual(new Set([VIEW]));
  });

  it("says a drawing stands in while no picture is cleared", async () => {
    const api = vendorsApi(weddingsMe(["VC"]), {
      [VIEW]: () => ok(clientViewFixture({ gallery: [], description: null })),
    });
    await renderWithApi(page, api.fetch);
    expect(await screen.findByText(/^There are no pictures it may see yet/)).toBeOnTheScreen();
    expect(screen.queryByText("Their work")).toBeNull();
  });

  it("loads", async () => {
    await renderWithApi(page, pendingFetch);
    expect(screen.getByTestId("vendor-preview-loading")).toBeOnTheScreen();
  });

  it("is not found for one taken off the list", async () => {
    const api = vendorsApi(weddingsMe(["VC"]), { [VIEW]: () => failure("not_found", 404) });
    await renderWithApi(page, api.fetch);
    expect(await screen.findByText("Vendor not found")).toBeOnTheScreen();
  });

  it("is closed while the weddings are off", async () => {
    await renderWithApi(page, vendorsApi(weddingsMe(["SA"], { features: [] })).fetch);
    expect(await screen.findByTestId("vendors-off")).toBeOnTheScreen();
  });
});
