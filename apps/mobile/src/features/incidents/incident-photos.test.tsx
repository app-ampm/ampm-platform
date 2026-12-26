import { onlineManager } from "@tanstack/react-query";

import { errors, MAX_INCIDENT_PHOTOS, type IncidentPhoto } from "@ampm/core";

import { DayKeeper } from "@/lib/day-store/day-keeper";
import { testFile } from "@/lib/day-store/day-store.test-utils";

import { ok, type Route } from "../../test/api";
import { setToday } from "../../test/clock";
import { act, fireEvent, screen, waitFor } from "../../test/render";
import { dayMe, KABIR_ID } from "../wedding-readiness/readiness.test-utils";
import {
  renderWithApi,
  WEDDING_ID,
  weddingFixture,
  weddingSummaryFixture,
} from "../weddings/weddings.test-utils";
import { IncidentsPage } from "./incidents-page";
import {
  FAINT,
  incidentFixture,
  INCIDENTS,
  incidentsApi,
  incidentsFixture,
  KABIR,
  NOW,
} from "./incidents.test-utils";
import { takePhoto } from "@/features/record-photos/take-photo";

/* D-416: what was photographed of an incident, by anybody who may write about it. */

jest.mock("expo-router", () => ({
  useRouter: () => ({ push: jest.fn(), back: jest.fn(), replace: jest.fn() }),
}));
jest.mock("@/features/record-photos/take-photo", () => ({
  PHOTO_WAYS: [{ source: "camera", label: "Take a photo", icon: "camera" }],
  takePhoto: jest.fn(async () => ({ base64: "/9j/4A==" })),
}));

const ID = "018f0000-0000-7000-8000-000000910401";
const photo = (overrides: Partial<IncidentPhoto> = {}): IncidentPhoto => ({
  id: ID,
  by: { id: KABIR.id, name: KABIR.name },
  at: "2027-02-13T12:05:00.000Z",
  thumbnailUrl: "/media/blob?key=small",
  webUrl: "/media/blob?key=large",
  ...overrides,
});
const wet = (photos: readonly IncidentPhoto[]) => incidentFixture({ photos: [...photos] });
const all = (photos: readonly IncidentPhoto[]) => incidentsFixture({ incidents: [wet(photos)] });
const pathOf = (photoId: string) => `${INCIDENTS}/${wet([]).id}/photos/${photoId}`;
const page = <IncidentsPage wedding={weddingFixture()} />;
const press = async (testID: string) => fireEvent.press(await screen.findByTestId(testID));
const open = (role: Parameters<typeof dayMe>[0], photos: readonly IncidentPhoto[], route?: Route) =>
  renderWithApi(
    page,
    incidentsApi(dayMe(role), all(photos), route ? { [pathOf(ID)]: route } : {}).fetch,
  );

beforeEach(() => setToday(NOW));
afterEach(() => onlineManager.setOnline(true));

it("shows each in small, and one over the window with who took it", async () => {
  await open("PM", [photo()]);
  await press(`photo-${ID}`);
  expect(await screen.findByText("Kabir Hospitality, 17:35")).toBeOnTheScreen();
});

it("lets whoever runs the wedding take one off, asked in the same window", async () => {
  const taken = jest.fn(() => ok(all([])));
  await open("PM", [photo()], taken);
  await press(`photo-${ID}`);
  await press("photo-off");
  expect(taken).not.toHaveBeenCalled();
  await press("photo-off-yes");
  await waitFor(() => expect(taken).toHaveBeenCalled());
  await waitFor(() => expect(screen.queryByTestId("photo-viewer")).toBeNull());
  expect(screen.queryByTestId(`photo-${ID}`)).toBeNull();
});

it.each([
  ["theirs", { id: dayMe("CD").principal.userId, name: "Me" }, true],
  ["somebody else's", { id: KABIR_ID, name: "Kabir" }, false],
])("lets anybody else of the team take off only their own: %s", async (_, by, canTakeOff) => {
  await open("CD", [photo({ by })]);
  await press(`photo-${ID}`);
  await screen.findByTestId("photo-viewer");
  expect(screen.queryByTestId("photo-off") !== null).toBe(canTakeOff);
});

it("says why the camera wouldn't open", async () => {
  jest.mocked(takePhoto).mockRejectedValueOnce(errors.forbidden("AMPM can’t use the camera"));
  await open("PM", []);
  await press("photo-from-camera");
  expect((await screen.findAllByText("AMPM can’t use the camera")).length).toBeGreaterThan(0);
});

it("says that an incident holds no more", async () => {
  const many = Array.from({ length: MAX_INCIDENT_PHOTOS }, (_, n) =>
    photo({ id: `018f0000-0000-7000-8000-0000009105${String(n).padStart(2, "0")}` }),
  );
  await open("PM", many);
  expect(await screen.findByText("10 photos, as many as an incident holds.")).toBeOnTheScreen();
  expect(screen.queryByTestId("photo-from-camera")).toBeNull();
});

it("is seen with what was fixed, too", async () => {
  const fixed = { ...FAINT, photos: [photo()] };
  await renderWithApi(
    page,
    incidentsApi(dayMe("PM"), incidentsFixture({ incidents: [fixed] })).fetch,
  );
  await fireEvent.press(await screen.findByText(FAINT.title));
  expect(await screen.findByText("Kabir Hospitality, 17:35")).toBeOnTheScreen();
});

it("waits on a phone without a signal, and says so on the incident", async () => {
  const me = dayMe("PM");
  let made = 0;
  const random = () => `00000000-0000-4000-8000-${String((made += 1)).padStart(12, "0")}`;
  const keeper = new DayKeeper({ file: testFile(), random });
  await (await keeper.open("/me"))?.answered(me);
  const named = { wedding: weddingSummaryFixture(), from: "2027-02-05", until: "2027-02-16" };
  await keeper.learn(me.principal.userId, {
    ...{ closesAfterHours: 72, signInEndsAt: null, weddings: [named] },
  });
  const api = incidentsApi(me, all([photo()]));
  await renderWithApi(page, api.fetch, { kept: keeper });
  await screen.findByTestId(`photo-${ID}`);
  await act(async () => onlineManager.setOnline(false));
  expect(await screen.findByText("1 photo. It needs a signal to show.")).toBeOnTheScreen();
  await press("photo-from-camera");
  expect(await screen.findByText("1 photo waits for a signal")).toBeOnTheScreen();
  expect(await keeper.photos.next([])).toMatchObject({ projectId: WEDDING_ID });
});
