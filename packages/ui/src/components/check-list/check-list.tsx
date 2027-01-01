import { View, type ViewProps } from "react-native";

import { cn } from "../../lib/cn";
import { Icon } from "../icon";
import { Text } from "../text";

export interface CheckListProps extends Omit<ViewProps, "children"> {
  /** A line each, in the reader's words. */
  readonly items: readonly string[];
  /** `check` (default) for what they get, `lock` for what is not open to them. */
  readonly icon?: "check" | "lock" | undefined;
  /** `lg` where the list is what the page is about (APlans' "What you get"). */
  readonly size?: "md" | "lg" | undefined;
  readonly className?: string;
}

/**
 * What is in something, or what is not, ruled above, between and below (APlans, ADemo).
 *
 *   <CheckList items={["Look inside three real hotels", "Save them and compare them"]} />
 */
export function CheckList({
  items,
  icon = "check",
  size = "md",
  className,
  ...rest
}: CheckListProps) {
  return (
    <View
      accessibilityRole="list"
      className={cn("flex flex-col border-b border-subtle", className)}
      {...rest}
    >
      {items.map((text) => (
        <View
          key={text}
          role="listitem"
          className={cn(
            "flex flex-row items-start gap-3.5 border-t border-subtle",
            size === "lg" ? "py-3.5" : "py-3",
          )}
        >
          <Icon
            name={icon}
            size="sm"
            tone={icon === "check" ? "accent" : "muted"}
            className={size === "lg" ? "mt-1" : "mt-0.5"}
          />
          <Text tone="primary" className={cn("flex-1", size === "lg" ? "text-lg" : "text-md")}>
            {text}
          </Text>
        </View>
      ))}
    </View>
  );
}
