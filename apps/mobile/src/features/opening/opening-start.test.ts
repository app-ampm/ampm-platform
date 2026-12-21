import Storage from "expo-sqlite/kv-store";

import type * as OpeningStart from "./opening-start";
import { FULL, SHORT } from "./timeline";

jest.mock("expo-sqlite/kv-store", () => ({
  __esModule: true,
  default: { getItemSync: jest.fn(), setItemSync: jest.fn() },
}));

const getItemSync = jest.mocked(Storage.getItemSync);
const setItemSync = jest.mocked(Storage.setItemSync);

/** The app starting afresh: the module that remembers it has played is loaded again. */
function startApp(): typeof OpeningStart {
  let start: typeof OpeningStart | undefined;
  jest.isolateModules(() => {
    jest.doMock("expo-sqlite/kv-store", () => ({ __esModule: true, default: Storage }));
    start = jest.requireActual<typeof OpeningStart>("./opening-start");
  });
  if (!start) throw new Error("opening-start did not load");
  return start;
}

const MORNING = new Date(2026, 11, 21, 9);
const NIGHT = new Date(2026, 11, 21, 23, 59);
const TOMORROW = new Date(2026, 11, 22, 0, 1);

describe("openingForThisStart", () => {
  let day: string | null;
  beforeEach(() => {
    day = null;
    getItemSync.mockImplementation(() => day);
    setItemSync.mockImplementation((_key, value) => {
      day = String(value);
    });
  });

  it("is full the first time in a day by the phone's own date, and short after that", () => {
    expect(startApp().openingForThisStart(false, MORNING)).toEqual(FULL);
    expect(startApp().openingForThisStart(false, NIGHT)).toEqual(SHORT);
    expect(startApp().openingForThisStart(false, TOMORROW)).toEqual(FULL);
  });

  it("plays once for each start, however often the layout mounts", () => {
    const { openingForThisStart } = startApp();
    expect(openingForThisStart(false, MORNING)).toEqual(FULL);
    expect(openingForThisStart(false, MORNING)).toBeNull();
  });

  it("is none with Reduce Motion on, and keeps the day's full one for later", () => {
    expect(startApp().openingForThisStart(true, MORNING)).toBeNull();
    expect(day).toBeNull();
    expect(startApp().openingForThisStart(false, NIGHT)).toEqual(FULL);
  });

  it("is short when the phone can't store the day", () => {
    getItemSync.mockImplementation(() => {
      throw new Error("disk full");
    });
    expect(startApp().openingForThisStart(false, MORNING)).toEqual(SHORT);
  });
});
