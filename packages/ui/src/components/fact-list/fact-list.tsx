import { View, type ViewProps } from "react-native";

import { cn } from "../../lib/cn";
import { Text } from "../text";

export interface FactListItem {
  readonly key: string;
  /** What or when, at the left: "Rooms", "By 13 Nov", "3 Nov". */
  readonly label: string;
  readonly title: string;
  /** A quieter line under the title. */
  readonly detail?: string | undefined;
}

export interface FactListProps extends Omit<ViewProps, "children"> {
  readonly items: readonly FactListItem[];
  readonly className?: string;
}

/**
 * Facts one under another, each beside a short label: what changed between two versions, what happens
 * once a proposal is accepted, what has happened to an enquiry so far. It stands on a card and takes its
 * colours from it; each row reads as one element.
 *
 *   <FactList items={[{ key: "now", label: "Now", title: "They hold it for you", detail: "80 rooms" }]} />
 */
export function FactList({ items, className, ...rest }: FactListProps) {
  return (
    <View accessibilityRole="list" className={cn("flex flex-col", className)} {...rest}>
      {items.map(({ key, label, title, detail }, index) => (
        <View
          key={key}
          role="listitem"
          accessible
          accessibilityLabel={[label, title, detail].filter(Boolean).join(", ")}
          className={cn(
            "flex flex-row items-start gap-4 py-2.5",
            index > 0 && "border-t border-subtle",
          )}
        >
          <Text weight="bold" tone="muted" className="w-20 shrink-0 text-md">
            {label}
          </Text>
          <View className="min-w-0 flex-1">
            <Text weight="extrabold">{title}</Text>
            {detail ? (
              <Text tone="muted" className="text-md">
                {detail}
              </Text>
            ) : null}
          </View>
        </View>
      ))}
    </View>
  );
}
