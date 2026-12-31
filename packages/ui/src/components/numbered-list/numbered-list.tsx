import { View, type ViewProps } from "react-native";

import { cn } from "../../lib/cn";
import { Text } from "../text";

export interface NumberedListItem {
  readonly key: string;
  readonly title: string;
  readonly detail?: string | undefined;
}

export interface NumberedListProps extends Omit<ViewProps, "children"> {
  readonly items: readonly NumberedListItem[];
  readonly className?: string;
}

/**
 * A few things in order, each beside its number in the display face: how to find a hotel, what happens next, what has
 * happened so far (AStart, AAsk, ALead). Steps that are done or to come are a `Stepper`.
 *
 *   <NumberedList items={[{ key: "place", title: "Pick a place", detail: "Udaipur, Jaipur, Goa." }]} />
 */
export function NumberedList({ items, className, ...rest }: NumberedListProps) {
  return (
    <View
      accessibilityRole="list"
      className={cn("flex flex-col border-b border-subtle", className)}
      {...rest}
    >
      {items.map(({ key, title, detail }, index) => (
        <View
          key={key}
          role="listitem"
          accessible
          accessibilityLabel={[`${index + 1}. ${title}`, detail].filter(Boolean).join(". ")}
          className="flex flex-row items-start gap-4 border-t border-subtle py-3.5"
        >
          <Text
            variant="stat"
            tone="accent"
            accessibilityRole="text"
            className="min-w-5 shrink-0 text-3xl"
          >
            {index + 1}
          </Text>
          <View className="min-w-0 flex-1">
            <Text weight="semibold" tone="primary" className="text-md">
              {title}
            </Text>
            {detail ? <Text className="text-md">{detail}</Text> : null}
          </View>
        </View>
      ))}
    </View>
  );
}
