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
  /** `accent` where the labels are days that lead somewhere (AAccept); muted otherwise. */
  readonly labelTone?: "muted" | "accent" | undefined;
  readonly className?: string;
}

/**
 * Facts one under another, each beside a short label: what changed between two versions, what happens
 * once a proposal is accepted, what has happened to an enquiry so far. Ruled above, between and below. It stands on a card and takes its
 * colours from it; each row reads as one element.
 *
 *   <FactList items={[{ key: "now", label: "Now", title: "They hold it for you", detail: "80 rooms" }]} />
 */
export function FactList({ items, labelTone = "muted", className, ...rest }: FactListProps) {
  return (
    <View
      accessibilityRole="list"
      className={cn("flex flex-col border-b border-subtle", className)}
      {...rest}
    >
      {items.map(({ key, label, title, detail }) => (
        <View
          key={key}
          role="listitem"
          accessible
          accessibilityLabel={[label, title, detail].filter(Boolean).join(", ")}
          className="flex flex-row items-start gap-5 border-t border-subtle py-3"
        >
          <Text tone={labelTone} className="w-24 shrink-0 text-sm md:w-28">
            {label}
          </Text>
          <View className="min-w-0 flex-1">
            <Text weight="semibold" tone="primary" className="text-md">
              {title}
            </Text>
            {detail ? <Text variant="bodySmall">{detail}</Text> : null}
          </View>
        </View>
      ))}
    </View>
  );
}
