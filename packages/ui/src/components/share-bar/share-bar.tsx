import { View, type ViewProps } from "react-native";

import { cn } from "../../lib/cn";
import { Text } from "../text";
import {
  shareBarStyles,
  shareKeyStyles,
  sharePartStyles,
  type ShareBarTone,
} from "./share-bar.styles";

export interface SharePart {
  readonly key: string;
  /** How big it is beside the others, in whatever they are all counted in. Nothing of it: it is left out. */
  readonly value: number;
  /**
   * `highlight` what is done, `brand` what needs the person now, `quiet` what is settled for later, `empty`
   * what is still open.
   */
  readonly tone: ShareBarTone;
  /** The words beside its colour: "Paid, ₹50 L". */
  readonly label: string;
  /** Spoken instead, where the words are shortened: "Paid, ₹50,00,000". */
  readonly spoken?: string | undefined;
}

export interface ShareBarProps extends Omit<ViewProps, "children"> {
  /** The parts, in the order they are drawn. */
  readonly parts: readonly SharePart[];
  /** The words are short enough to stand in one line on a phone too: "251 yes", "17 no". */
  readonly hasShortWords?: boolean | undefined;
  readonly className?: string;
}

/** What one colour stands for. The bar itself is skipped by a screen reader: these say all of it. */
function PartKey({ part, isShort }: { readonly part: SharePart; readonly isShort: boolean }) {
  const { tone, label, spoken = label } = part;
  return (
    <View
      accessible
      role="listitem"
      accessibilityLabel={spoken}
      className={cn("flex-row items-center gap-2", !isShort && "w-1/2 pr-2 md:w-auto md:pr-0")}
    >
      <View className={shareKeyStyles({ tone })} />
      <Text weight="semibold" tone="primary" className="min-w-0 shrink text-sm md:text-base">
        {label}
      </Text>
    </View>
  );
}

/**
 * One whole in its parts, as a bar with the words under it (App-Budget, Portal-Budget): what is paid, due,
 * agreed and still open. A single measure of how far something has come is a `ProgressBar`.
 *
 *   <ShareBar
 *     parts={[
 *       { key: "paid", value: 50, tone: "highlight", label: "Paid, ₹50 L", spoken: "Paid, ₹50,00,000" },
 *       { key: "open", value: 24.6, tone: "empty", label: "Not decided, ₹24.6 L" },
 *     ]}
 *   />
 */
export function ShareBar({
  parts,
  hasShortWords = false,
  className,
  testID,
  ...rest
}: ShareBarProps) {
  const shown = parts.filter(({ value }) => value > 0);
  if (shown.length === 0) return null;
  return (
    <View className={cn("gap-3 md:gap-4", className)} testID={testID} {...rest}>
      <View
        aria-hidden
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        className={shareBarStyles}
      >
        {shown.map(({ key, value, tone }) => (
          <View
            key={key}
            className={sharePartStyles({ tone })}
            // Each part's width is its share of the whole.
            style={{ flexGrow: value, flexBasis: 0 }}
            testID={testID ? `${testID}-${key}` : undefined}
          />
        ))}
      </View>
      <View
        role="list"
        className={cn(
          "flex-row flex-wrap gap-y-1.5 md:gap-x-7",
          hasShortWords && "justify-between gap-x-3 md:justify-start",
        )}
      >
        {shown.map((part) => (
          <PartKey key={part.key} part={part} isShort={hasShortWords} />
        ))}
      </View>
    </View>
  );
}
