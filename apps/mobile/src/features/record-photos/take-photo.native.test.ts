import { Directory, File } from "expo-file-system";
import * as ImagePicker from "expo-image-picker";

import { PHOTO_WAYS, takePhoto } from "./take-photo.native";

/* D-416: a photo leaves the picker's own folder at once; only the day's encrypted file keeps it. */

const mockFiles = new Set<string>();
jest.mock("expo-file-system", () => {
  const entry = (join: (...parts: readonly string[]) => string) =>
    class {
      readonly path: string;
      constructor(...parts: readonly string[]) {
        this.path = join(...parts);
      }
      get exists() {
        return mockFiles.has(this.path);
      }
      delete() {
        mockFiles.delete(this.path);
      }
    };
  const join = (...parts: readonly string[]) => parts.join("/");
  return { File: entry(join), Directory: entry(join), Paths: { cache: "cache" } };
});
jest.mock("expo-image-picker", () => ({
  requestCameraPermissionsAsync: jest.fn(async () => ({ granted: true })),
  launchCameraAsync: jest.fn(async () => {
    mockFiles.add("cache/ImagePicker").add("cache/one.jpg");
    return { canceled: false, assets: [{ uri: "cache/one.jpg", base64: "/9j/4A==" }] };
  }),
  launchImageLibraryAsync: jest.fn(async () => ({ canceled: true, assets: null })),
}));

beforeEach(() => mockFiles.clear());

it("offers the camera and the phone's own pictures", () => {
  expect(PHOTO_WAYS.map(({ source }) => source)).toEqual(["camera", "library"]);
  expect([File, Directory]).toHaveLength(2);
});

it("answers the picture and leaves no copy of it", async () => {
  await expect(takePhoto("camera")).resolves.toEqual({ base64: "/9j/4A==" });
  expect(ImagePicker.launchCameraAsync).toHaveBeenCalledWith(
    expect.objectContaining({ base64: true, exif: false }),
  );
  expect([...mockFiles]).toEqual([]);
});

it("is nothing when nobody picked one, and says so when the camera isn't allowed", async () => {
  await expect(takePhoto("library")).resolves.toBeNull();
  jest
    .mocked(ImagePicker.requestCameraPermissionsAsync)
    .mockResolvedValueOnce({ granted: false } as ImagePicker.CameraPermissionResponse);
  await expect(takePhoto("camera")).rejects.toMatchObject({ code: "forbidden" });
});
