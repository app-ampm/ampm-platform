import type { Href } from "expo-router";

import type { TextVariant } from "../text";

export interface LinkInTextProps {
  /** A page of the app, or a full URL with `external`. */
  readonly href: Href | string;
  /** The words of the sentence that are the link. */
  readonly children: string;
  /** The sentence's own size, which the link keeps. */
  readonly textVariant?: TextVariant | undefined;
  /** Opens the system browser instead of a page of the app. */
  readonly external?: boolean | undefined;
  readonly testID?: string | undefined;
}
