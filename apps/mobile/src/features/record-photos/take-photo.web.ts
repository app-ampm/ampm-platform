import { pickFile } from "@ampm/ui";

import type { PhotoWay, TakePhoto } from "./take-photo.types";

/** A browser on a phone offers its camera by itself. */
export const PHOTO_WAYS: readonly PhotoWay[] = [
  { source: "library", label: "Add a photo", icon: "camera" },
];

export const takePhoto: TakePhoto = async () => {
  const picked = await pickFile("image/jpeg,image/png,image/webp");
  return picked && { file: picked.file };
};
