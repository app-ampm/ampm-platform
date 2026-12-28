import * as SecureStore from "expo-secure-store";

import { readStoredToken, storeToken } from "./token-store.native";

let mockHasNote = true;
const mockCreate = jest.fn(() => {
  mockHasNote = true;
});
jest.mock("expo-file-system", () => ({
  Paths: { document: "file:///documents" },
  File: class {
    get exists() {
      return mockHasNote;
    }
    create = () => mockCreate();
  },
}));

const KEY = "ampm.accessToken";
const kept = jest.mocked(SecureStore.getItemAsync);

describe("the token on a phone", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockHasNote = true;
    kept.mockResolvedValue("one-from-before");
  });

  it("is what the phone kept, on an app that opened before", async () => {
    expect(await readStoredToken(KEY)).toBe("one-from-before");
    expect(SecureStore.deleteItemAsync).not.toHaveBeenCalled();
  });

  it("is none once the app was deleted and put back, and that is looked at once", async () => {
    mockHasNote = false;
    expect(await readStoredToken(KEY)).toBeNull();
    expect(SecureStore.deleteItemAsync).toHaveBeenCalledWith(KEY);
    expect(await readStoredToken(KEY)).toBe("one-from-before");
    expect(mockCreate).toHaveBeenCalledTimes(1);
  });

  it("stays on this phone alone, and is read only while it is unlocked", async () => {
    storeToken(KEY, "new-one", "device");
    await new Promise(process.nextTick);
    expect(SecureStore.setItemAsync).toHaveBeenCalledWith(KEY, "new-one", {
      keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
    });
  });
});
