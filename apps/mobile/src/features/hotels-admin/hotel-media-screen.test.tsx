import type { MediaAssetView } from "@ampm/core";
import { pickFile } from "@ampm/ui";
import type * as UiModule from "@ampm/ui";

import { fireEvent, screen, waitFor } from "../../test/render";
import { HotelMediaScreen } from "./hotel-media-screen";
import {
  destinationListItemFixture,
  failure,
  HOTEL_ID,
  hotelStaffDetailViewFixture,
  mediaAssetFixture,
  ok,
  renderWithApi,
  routedFetch,
  type FetchFn,
} from "./hotels-admin.test-utils";

jest.mock("expo-router", () => ({
  useRouter: () => ({ push: jest.fn(), back: jest.fn(), replace: jest.fn() }),
}));

jest.mock("react-native/Libraries/Utilities/useWindowDimensions", () => ({
  __esModule: true,
  default: () => ({ width: 1280, height: 900, scale: 2, fontScale: 1 }),
}));

jest.mock("@ampm/ui", () => ({
  ...jest.requireActual<typeof UiModule>("@ampm/ui"),
  pickFile: jest.fn(),
}));

const CLEAN_ID = "018f0000-0000-7000-8000-0000000c0a01";
const NEW_ID = "018f0000-0000-7000-8000-0000000c0a02";

interface Captured {
  registered?: unknown;
  uploaded?: boolean;
  patched?: unknown;
  deletedId?: string;
}

function mediaFetch(
  captured: Captured,
  items: MediaAssetView[] = [mediaAssetFixture({ id: CLEAN_ID })],
  failUpload = false,
): FetchFn {
  return routedFetch({
    [`/hotels-admin/hotels/${HOTEL_ID}`]: () => ok(hotelStaffDetailViewFixture()),
    "/hotels-admin/destinations": () => ok({ items: [destinationListItemFixture()] }),
    "/media": (init) => {
      if (init?.method === "POST") {
        captured.registered = JSON.parse(String(init.body));
        return ok(mediaAssetFixture({ id: NEW_ID, scanStatus: "pending", caption: null }));
      }
      return ok({ items, nextCursor: null });
    },
    [`/media/${NEW_ID}/upload`]: () => {
      if (failUpload) return failure("validation_failed", 400);
      captured.uploaded = true;
      return ok(mediaAssetFixture({ id: NEW_ID, scanStatus: "clean", caption: null }));
    },
    [`/media/${NEW_ID}`]: (init) => {
      if (init?.method === "DELETE") captured.deletedId = NEW_ID;
      return ok({ id: NEW_ID });
    },
    [`/media/${CLEAN_ID}`]: (init) => {
      if (init?.method === "DELETE") {
        captured.deletedId = CLEAN_ID;
        return ok({ id: CLEAN_ID });
      }
      captured.patched = JSON.parse(String(init?.body));
      return ok(mediaAssetFixture({ id: CLEAN_ID, ...(captured.patched as object) }));
    },
    [`/media/${CLEAN_ID}/download-url`]: () =>
      ok({ url: "https://signed.test/thumb.jpg", expiresAt: "2026-11-09T00:00:00Z" }),
    [`/media/${NEW_ID}/download-url`]: () =>
      ok({ url: "https://signed.test/new.jpg", expiresAt: "2026-11-09T00:00:00Z" }),
  });
}

async function renderManager(
  captured: Captured,
  items?: MediaAssetView[],
  failUpload = false,
): Promise<void> {
  await renderWithApi(
    <HotelMediaScreen hotelId={HOTEL_ID} />,
    mediaFetch(captured, items, failUpload),
  );
}

/** Drive the add-media modal: open it, pick the mocked file (wait for it to land), then save. */
async function addViaSheet(): Promise<void> {
  await fireEvent.press(await screen.findByTestId("media-add"));
  await fireEvent.press(await screen.findByTestId("media-add-choose"));
  await screen.findByText("Change"); // the picker shows "Change" once a file is chosen
  await fireEvent.press(screen.getByTestId("media-add-submit"));
}

beforeEach(() => {
  jest.mocked(pickFile).mockReset();
});

describe("HotelMediaScreen", () => {
  it("lists a hotel's photos with who sees them and whether we may show them", async () => {
    await renderManager({});
    expect(await screen.findByText("Lobby at dusk")).toBeOnTheScreen();
    expect(screen.getByText("Only the team")).toBeOnTheScreen();
    expect(screen.getByText("Needs consent")).toBeOnTheScreen();
    // A photo that passed its check says nothing of it: only one still being checked does.
    expect(screen.queryByText("Ready")).toBeNull();
  });

  it("opens the profile editor from the hotel's screen", async () => {
    await renderManager({});
    await fireEvent.press(await screen.findByTestId("hotel-edit-profile"));
    expect(await screen.findByDisplayValue("The Lakeside Palace")).toBeOnTheScreen();
    expect(screen.getByTestId("hotel-profile-submit")).toBeOnTheScreen();
  });

  it("adds a photo through the modal: pick, keep the defaults, save", async () => {
    const captured: Captured = {};
    jest.mocked(pickFile).mockResolvedValue({
      file: new Blob(["x"], { type: "image/jpeg" }),
      mimeType: "image/jpeg",
      sizeBytes: 3,
      name: "x.jpg",
    });
    await renderManager(captured);
    await addViaSheet();
    expect(await screen.findByText("Photo added")).toBeOnTheScreen();
    expect(captured.registered).toEqual({
      ownerType: "hotel",
      ownerId: HOTEL_ID,
      kind: "image",
      mimeType: "image/jpeg",
      sizeBytes: 3,
      caption: null,
      visibility: "internal",
      rightsStatus: "consent_required",
    });
    expect(captured.uploaded).toBe(true);
  });

  it("adds a video through the modal (kind from the file)", async () => {
    const captured: Captured = {};
    jest.mocked(pickFile).mockResolvedValue({
      file: new Blob(["x"], { type: "video/mp4" }),
      mimeType: "video/mp4",
      sizeBytes: 3,
      name: "clip.mp4",
    });
    await renderManager(captured);
    await addViaSheet();
    expect(await screen.findByText("Video added")).toBeOnTheScreen();
    expect((captured.registered as { kind?: string }).kind).toBe("video");
    expect(captured.uploaded).toBe(true);
  });

  it("sets visibility and rights in the modal before saving", async () => {
    const captured: Captured = {};
    jest.mocked(pickFile).mockResolvedValue({
      file: new Blob(["x"], { type: "image/jpeg" }),
      mimeType: "image/jpeg",
      sizeBytes: 3,
      name: "x.jpg",
    });
    await renderManager(captured);
    await fireEvent.press(await screen.findByTestId("media-add"));
    await fireEvent.press(await screen.findByTestId("media-add-choose"));
    await screen.findByText("Change");
    await fireEvent.press(screen.getByTestId("media-visibility-client"));
    await fireEvent.press(screen.getByTestId("media-rights-owned"));
    await fireEvent.press(screen.getByTestId("media-add-submit"));
    expect(await screen.findByText("Photo added")).toBeOnTheScreen();
    expect(captured.registered).toMatchObject({ visibility: "client", rightsStatus: "owned" });
  });

  it("shows a video asset with a video name, a11y label and no broken thumbnail", async () => {
    await renderManager({}, [
      mediaAssetFixture({ kind: "video", mimeType: "video/mp4", caption: null }),
    ]);
    expect(await screen.findByText("Untitled video")).toBeOnTheScreen();
    expect(screen.getByLabelText("Video")).toBeOnTheScreen();
  });

  it("refuses a file over the size limit when choosing it", async () => {
    const captured: Captured = {};
    jest.mocked(pickFile).mockResolvedValue({
      file: new Blob(["x"], { type: "video/mp4" }),
      mimeType: "video/mp4",
      sizeBytes: 26 * 1024 * 1024,
      name: "big.mp4",
    });
    await renderManager(captured);
    await fireEvent.press(await screen.findByTestId("media-add"));
    await fireEvent.press(await screen.findByTestId("media-add-choose"));
    expect(await screen.findByText(/over the 25 MB limit/)).toBeOnTheScreen();
    expect(screen.getByText("No file chosen")).toBeOnTheScreen();
    expect(captured.registered).toBeUndefined();
  });

  it("treats a blank-type file with a video extension as a video", async () => {
    const captured: Captured = {};
    jest.mocked(pickFile).mockResolvedValue({
      file: new Blob(["x"], { type: "" }),
      mimeType: "application/octet-stream",
      sizeBytes: 3,
      name: "walkthrough.mp4",
    });
    await renderManager(captured);
    await addViaSheet();
    expect(await screen.findByText("Video added")).toBeOnTheScreen();
    expect((captured.registered as { kind?: string }).kind).toBe("video");
  });

  it("points at the website when nothing can be picked", async () => {
    const captured: Captured = {};
    jest.mocked(pickFile).mockResolvedValue(null);
    await renderManager(captured);
    await fireEvent.press(await screen.findByTestId("media-add"));
    await fireEvent.press(await screen.findByTestId("media-add-choose"));
    expect(await screen.findByText("Add photos from the website")).toBeOnTheScreen();
    expect(captured.registered).toBeUndefined();
  });

  it("cleans up the pending asset when the upload leg fails", async () => {
    const captured: Captured = {};
    jest.mocked(pickFile).mockResolvedValue({
      file: new Blob(["x"], { type: "image/jpeg" }),
      mimeType: "image/jpeg",
      sizeBytes: 3,
      name: "x.jpg",
    });
    await renderManager(captured, undefined, true);
    await fireEvent.press(await screen.findByTestId("media-add"));
    await fireEvent.press(await screen.findByTestId("media-add-choose"));
    await screen.findByText("Change");
    await fireEvent.press(screen.getByTestId("media-add-submit"));
    await waitFor(() => expect(captured.deletedId).toBe(NEW_ID));
    expect(captured.registered).toBeDefined();
    expect(captured.uploaded).toBeUndefined();
  });

  it("edits a photo's caption, visibility and rights", async () => {
    const captured: Captured = {};
    await renderManager(captured);
    await fireEvent.press(await screen.findByTestId(`media-edit-${CLEAN_ID}`));
    expect(await screen.findByText("Edit photo")).toBeOnTheScreen();
    // Wait for the form to seed from the photo before changing it.
    await screen.findByDisplayValue("Lobby at dusk");
    await fireEvent.press(screen.getByTestId("media-visibility-client"));
    await fireEvent.press(screen.getByTestId("media-rights-owned"));
    await fireEvent.press(screen.getByTestId("media-edit-submit"));
    expect(await screen.findByText("Photo updated")).toBeOnTheScreen();
    expect(captured.patched).toEqual({
      caption: "Lobby at dusk",
      visibility: "client",
      rightsStatus: "owned",
    });
  });

  it("warns that rights must be cleared before a client-facing photo is shown (GP-20)", async () => {
    await renderManager({});
    await fireEvent.press(await screen.findByTestId(`media-edit-${CLEAN_ID}`));
    await screen.findByDisplayValue("Lobby at dusk");
    // The photo's rights are still "consent needed"; making it client-facing must prompt for rights.
    await fireEvent.press(screen.getByTestId("media-visibility-client"));
    expect(await screen.findByTestId("media-rights-hint")).toBeOnTheScreen();
  });

  it("removes a photo after confirming", async () => {
    const captured: Captured = {};
    await renderManager(captured);
    await fireEvent.press(await screen.findByTestId(`media-delete-${CLEAN_ID}`));
    expect(await screen.findByText(/Remove Lobby at dusk/)).toBeOnTheScreen();
    await fireEvent.press(screen.getByTestId("media-remove-confirm"));
    expect(await screen.findByText("Lobby at dusk was removed")).toBeOnTheScreen();
    expect(captured.deletedId).toBe(CLEAN_ID);
  });

  it("says when there are no photos yet", async () => {
    await renderManager({}, []);
    expect(await screen.findByText("No photos yet")).toBeOnTheScreen();
  });

  it("asks to sign in once the session has ended", async () => {
    await renderWithApi(
      <HotelMediaScreen hotelId={HOTEL_ID} />,
      routedFetch({ "/media": () => failure("unauthenticated", 401) }),
    );
    expect(await screen.findByText("Sign in to open the photos")).toBeOnTheScreen();
  });
});
