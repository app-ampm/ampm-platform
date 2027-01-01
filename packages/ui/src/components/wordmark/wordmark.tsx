import { Text as NativeText } from "react-native";

import { cn } from "../../lib/cn";
import { Text } from "../text";

export interface WordmarkProps {
  /** Another size than 30: `text-2xl` on a phone, `text-4xl` at a sign-in. */
  readonly className?: string | undefined;
}

/**
 * The product's name as the apps write it: "AMPM" in ivory and "verse" slanted in gold. It is no heading. The company's own
 * name, AMPM, stands alone on the website.
 *
 *   <Wordmark className="text-2xl" />
 */
export function Wordmark({ className }: WordmarkProps) {
  return (
    <Text
      variant="wordmark"
      className={cn("text-3xl", className)}
      accessibilityLabel="AMPMverse"
      numberOfLines={1}
    >
      AMPM
      {/* Its size is the line's own: only the face and the colour are another. */}
      <NativeText className="font-display-italic text-accent">verse</NativeText>
    </Text>
  );
}
