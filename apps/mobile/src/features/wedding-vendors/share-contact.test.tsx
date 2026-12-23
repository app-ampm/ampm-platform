import type { VendorOptionItem } from "@ampm/core";

import { setToday } from "../../test/clock";
import { fireEvent, screen, within } from "../../test/render";
import {
  ok,
  priyasMe,
  renderWithApi,
  TODAY,
  WEDDING_ID,
  weddingsMe,
  written,
} from "../weddings/weddings.test-utils";
import { VendorOptionScreen } from "./vendor-option-screen";
import { CHOSEN, ON_IT, optionsApi, WAITING, WEDDING_VENDORS } from "./wedding-vendors.test-utils";

/* Whether a wedding's family may ring a vendor it chose: AMPM decides, one wedding at a time (Q4, D-335). */

jest.mock("expo-router", () => ({
  useRouter: () => ({
    push: jest.fn(),
    back: jest.fn(),
    replace: jest.fn(),
    canGoBack: () => true,
  }),
}));

const vinay = () => weddingsMe(["VC"], ON_IT);
const pageOf = ({ id }: VendorOptionItem) => (
  <VendorOptionScreen projectId={WEDDING_ID} optionId={id} />
);
const press = async (testID: string) => fireEvent.press(await screen.findByTestId(testID));
const contact = async () => within(await screen.findByTestId("option-contact"));
const SHARED: VendorOptionItem = { ...CHOSEN, isContactShared: true };
const path = `${WEDDING_VENDORS}/${CHOSEN.id}/contact-sharing`;

beforeEach(() => setToday(TODAY));

it("shows the family's side of it before anything is shared", async () => {
  const api = optionsApi(vinay(), [CHOSEN]);
  await renderWithApi(pageOf(CHOSEN), api.fetch);
  expect((await contact()).getByText("Only the team sees this.")).toBeOnTheScreen();
  await press("share-contact");
  expect(await screen.findByText("Let the family ring Monsoon Frames?")).toBeOnTheScreen();
  expect(screen.getByText("Booking desk, +911234567041")).toBeOnTheScreen();
  expect(written(api)).toEqual([]);
  await press("share-contact-sheet-confirm");
  expect(await screen.findByText("The family can ring Monsoon Frames")).toBeOnTheScreen();
  expect(written(api)).toEqual([
    expect.objectContaining({ method: "PUT", path, body: { isShared: true } }),
  ]);
});

it("can be taken back", async () => {
  const api = optionsApi(vinay(), [SHARED]);
  await renderWithApi(pageOf(SHARED), api.fetch);
  expect((await contact()).getByText("The family sees this contact too.")).toBeOnTheScreen();
  await press("share-contact");
  await press("share-contact-sheet-confirm");
  expect(await screen.findByText("The family no longer sees whom to ring")).toBeOnTheScreen();
  expect(written(api)).toEqual([expect.objectContaining({ path, body: { isShared: false } })]);
});

it.each([
  ["before the family chose them", vinay, WAITING],
  ["by the Project Manager, who only reads it", priyasMe, CHOSEN],
])("is not offered %s", async (_when, me, option) => {
  await renderWithApi(pageOf(option), optionsApi(me(), [option]).fetch);
  expect((await contact()).getByText("Only the team sees this.")).toBeOnTheScreen();
  expect(screen.queryByTestId("share-contact")).toBeNull();
});

it("is not offered while there is no phone or email to give them", async () => {
  const routes = {
    [`${WEDDING_VENDORS}/${CHOSEN.id}/contact`]: () =>
      ok({ contactName: "Booking desk", phone: null, email: null }),
  };
  await renderWithApi(pageOf(CHOSEN), optionsApi(vinay(), [CHOSEN], { routes }).fetch);
  await contact();
  expect(screen.queryByTestId("share-contact")).toBeNull();
});
