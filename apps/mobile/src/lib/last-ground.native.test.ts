import type * as LastGround from "./last-ground.native";

const mockKept = new Map<string, string>();
let mockFails = false;
const mockSet = jest.fn((key: string, value: string) => {
  mockKept.set(key, value);
  return Promise.resolve();
});
jest.mock("expo-secure-store", () => ({
  getItem: (key: string) => {
    if (mockFails) throw new Error("The keychain is locked");
    return mockKept.get(key) ?? null;
  },
  setItemAsync: (key: string, value: string) => mockSet(key, value),
  deleteItemAsync: (key: string) => {
    mockKept.delete(key);
    return Promise.resolve();
  },
}));

/** The module as the app opens with it: it reads the store once. */
function opened(): typeof LastGround {
  let ground: typeof LastGround | undefined;
  jest.isolateModules(() => {
    ground = jest.requireActual<typeof LastGround>("./last-ground.native");
  });
  if (!ground) throw new Error("the module did not load");
  return ground;
}

describe("the phone's note of the last ground", () => {
  beforeEach(() => {
    mockKept.clear();
    mockSet.mockClear();
    mockFails = false;
  });

  it("is night until the team's light pages have been open, and day at the next opening", () => {
    const first = opened();
    expect(first.readLastGround()).toBe("night");
    first.keepLastGround("day");
    first.keepLastGround("day");
    expect(first.readLastGround()).toBe("day");
    expect(mockSet).toHaveBeenCalledTimes(1);
    expect(opened().readLastGround()).toBe("day");
  });

  it("is forgotten with the session", () => {
    const app = opened();
    app.keepLastGround("day");
    app.keepLastGround("night");
    expect(opened().readLastGround()).toBe("night");
  });

  it("is night while the phone's store cannot be read", () => {
    mockFails = true;
    expect(opened().readLastGround()).toBe("night");
  });
});
