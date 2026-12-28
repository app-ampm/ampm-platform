import { Image } from "expo-image";

/**
 * Forgets every picture the app has loaded, in memory and in the phone's own files, so that the next person who signs in
 * finds none of the last one's. A browser keeps its own and is left alone.
 *
 *   void forgetPictures();
 */
export const forgetPictures = async (): Promise<void> =>
  void (await Promise.allSettled([Image.clearMemoryCache(), Image.clearDiskCache()]));
