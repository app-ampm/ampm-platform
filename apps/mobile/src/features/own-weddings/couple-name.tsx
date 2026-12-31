import { Text, type TextProps } from "@ampm/ui";

export interface CoupleNameProps extends Omit<TextProps, "children"> {
  /** As AMPM wrote it: "Ananya & Kabir", or any other name. */
  readonly name: string;
}

/**
 * A wedding's name as a heading: a couple's on two lines, with the sign between them in gold (APortal), and any other name
 * as it is written. Read as one name.
 *
 *   <CoupleName name={wedding.name} className="text-6xl" />
 */
export function CoupleName({ name, ...rest }: CoupleNameProps) {
  const [first, second, ...more] = name.split(" & ");
  const isCouple = first && second && more.length === 0;
  return (
    <Text variant="display" accessibilityRole="header" accessibilityLabel={name} {...rest}>
      {isCouple ? (
        <>
          {`${first}\n`}
          <Text variant="display" tone="accent" accessibilityRole="none" {...rest}>
            &
          </Text>
          {` ${second}`}
        </>
      ) : (
        name
      )}
    </Text>
  );
}
