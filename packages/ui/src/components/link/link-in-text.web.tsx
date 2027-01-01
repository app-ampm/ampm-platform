import type { LinkInTextProps } from "./link-in-text.types";
import { Link } from "./link";

export type { LinkInTextProps } from "./link-in-text.types";

/** The browser's half of `LinkInText`: a real link, which already stands on the line of its sentence. */
export function LinkInText(props: LinkInTextProps) {
  return <Link variant="inline" {...props} />;
}
