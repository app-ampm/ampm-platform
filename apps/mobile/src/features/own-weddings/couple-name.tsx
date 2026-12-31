import { Text as NativeText } from "react-native";

import { Text, type TextProps } from "@ampm/ui";

export interface CoupleNameProps extends Omit<TextProps, "children"> {
  /** As AMPM wrote it: "Ananya & Kabir", or any other name. */
  readonly name: string;
  /** Both names on one line, as the team has them (AWedding). */
  readonly isOneLine?: boolean | undefined;
}

/**
 * A wedding's name as a heading: a couple's on two lines unless they are asked for on one, with the sign between them slanted in gold (APortal), and any
 * other name as it is written. Read as one name.
 *
 *   <CoupleName name={wedding.name} className="md:text-6.5xl" />
 */
export function CoupleName({ name, isOneLine = false, ...rest }: CoupleNameProps) {
  const [first, second, ...more] = name.split(" & ");
  const isCouple = first && second && more.length === 0;
  return (
    <Text variant="hero" accessibilityRole="header" accessibilityLabel={name} {...rest}>
      {isCouple ? (
        <>
          {`${first}${isOneLine ? " " : "\n"}`}
          {/* Its size is the line's own: only the face and the colour are another. */}
          <NativeText className="font-display-italic text-accent">&</NativeText>
          {` ${second}`}
        </>
      ) : (
        name
      )}
    </Text>
  );
}
