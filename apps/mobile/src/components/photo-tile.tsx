import type { ReactNode } from "react";
import { Pressable, View } from "react-native";

import { cn, focusRingStyles, pagePress, Text, type PageLink, type TextTone } from "@ampm/ui";

/** The name under the picture: a place, a hotel on a page about hotels, one of several kept. */
const NAME = {
  lg: "text-3xl md:text-4xl",
  md: "text-3xl",
  sm: "text-2xl",
} as const;

export interface PhotoTileProps extends PageLink {
  /** The picture, with its own height: `h-36 w-full rounded-md md:h-48`. */
  readonly picture: ReactNode;
  readonly name: string;
  readonly size?: keyof typeof NAME | undefined;
  /** At the right of the name: "14 hotels", "Udaipur". */
  readonly end?: string | undefined;
  /** The line under it. */
  readonly detail?: string | undefined;
  /** Gold for something to look at: "Old rate, 14 Jun". */
  readonly detailTone?: Extract<TextTone, "body" | "accent"> | undefined;
  readonly accessibilityLabel?: string | undefined;
  readonly testID?: string | undefined;
}

/**
 * A picture with its name straight under it, the whole of it opening a page (AStart's places, AHomeSub's "Saved
 * hotels", ADemo's hotels).
 *
 *   <PhotoTile picture={<Photo name="lake" className="h-48 w-full rounded-md" />} name="Udaipur" end="14 hotels" {...link(href)} />
 */
export function PhotoTile({
  picture,
  name,
  size = "md",
  end,
  detail,
  detailTone = "body",
  accessibilityLabel = [name, end, detail].filter(Boolean).join(", "),
  testID,
  ...page
}: PhotoTileProps) {
  return (
    <Pressable
      {...pagePress(page)}
      accessibilityLabel={accessibilityLabel}
      className={cn(
        "rounded-md active:opacity-80 web:cursor-pointer web:transition-opacity web:duration-base web:hover:opacity-90 web:motion-reduce:transition-none",
        focusRingStyles,
      )}
      testID={testID}
    >
      {picture}
      <View className="flex-row items-baseline justify-between gap-3 pt-3">
        <Text variant="heading" accessibilityRole="none" className={cn("shrink", NAME[size])}>
          {name}
        </Text>
        {end ? (
          <Text weight="semibold" tone="primary" className="shrink-0 text-sm">
            {end}
          </Text>
        ) : null}
      </View>
      {detail ? (
        <Text variant="bodySmall" tone={detailTone} className="pt-1 lg:text-sm">
          {detail}
        </Text>
      ) : null}
    </Pressable>
  );
}
