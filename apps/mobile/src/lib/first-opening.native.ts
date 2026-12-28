import { File, Paths } from "expo-file-system";

/**
 * Whether the app opens for the first time since it was put on this phone, and notes that it has. The note is a file of
 * the app's own, which goes with the app; what an iPhone keeps in its Keychain stays behind when the app is deleted.
 * A phone that can't say is taken as one that opened it before.
 *
 *   if (isFirstOpening()) await forgetWhatAnEarlierInstallLeft();
 */
export function isFirstOpening(): boolean {
  try {
    const note = new File(Paths.document, "opened-before");
    if (note.exists) return false;
    note.create();
    return true;
  } catch {
    return false;
  }
}
