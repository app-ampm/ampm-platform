import { Directory, File, Paths } from "expo-file-system";
import * as ImagePicker from "expo-image-picker";

import { errors } from "@ampm/core";

import { errorReporter } from "@/lib/error-reporter";

import type { PhotoWay, TakePhoto } from "./take-photo.types";

export const PHOTO_WAYS: readonly PhotoWay[] = [
  { source: "camera", label: "Take a photo", icon: "camera" },
  { source: "library", label: "Add from this phone", icon: "images" },
];

/** Enough to see what is wrong, at a megabyte or two; where it was taken stays out of it. */
const OPTIONS: ImagePicker.ImagePickerOptions = {
  mediaTypes: ["images"],
  quality: 0.5,
  base64: true,
  exif: false,
};

/** The picker leaves its files here, in the clear. */
const COPIES = "ImagePicker";

/** A photo of a wedding stays on the phone in the day's encrypted file alone. */
function forgetCopies(uris: readonly string[] = []): void {
  try {
    for (const uri of uris) {
      const file = new File(uri);
      if (file.exists) file.delete();
    }
    const all = new Directory(Paths.cache, COPIES);
    if (all.exists) all.delete();
  } catch (error) {
    errorReporter.report("app", error);
  }
}

const NO_CAMERA = "AMPM can’t use the camera. Allow it in this phone’s settings";

/** Takes one with the camera, or lets its owner pick one: AMPM sees no other picture of theirs. */
export const takePhoto: TakePhoto = async (source) => {
  // What was left when the phone closed the app under its camera.
  forgetCopies();
  if (source === "camera") {
    const { granted } = await ImagePicker.requestCameraPermissionsAsync();
    if (!granted) throw errors.forbidden(NO_CAMERA);
  }
  const { assets } = await (source === "camera"
    ? ImagePicker.launchCameraAsync(OPTIONS)
    : ImagePicker.launchImageLibraryAsync(OPTIONS));
  forgetCopies(assets?.map(({ uri }) => uri));
  const base64 = assets?.[0]?.base64;
  return base64 ? { base64 } : null;
};
