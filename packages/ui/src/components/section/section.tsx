import type { ReactNode } from "react";
import { View, type ViewProps } from "react-native";

import { cn } from "../../lib/cn";
import { Text } from "../text";

export interface SectionProps extends Omit<ViewProps, "children"> {
  readonly title: string;
  /** At the right of the title: "See all", "Compare them". */
  readonly trailing?: ReactNode;
  /** A line under the title: "Some help costs extra. Nothing starts until you accept it here." */
  readonly lead?: string | undefined;
  readonly children?: ReactNode;
  readonly className?: string;
}

/**
 * One part of a page, straight on the page: its title at 30, 36 at a desk, a way on at its right and what it holds
 * (AHomeSub's "Your enquiries", ALead's "What’s happened"). A part on a panel of its own is the app's `Panel`.
 *
 *   <Section title="Your enquiries" trailing={<Link href="/portal/requests" variant="standalone">See all</Link>}>
 *     <RowList>…</RowList>
 *   </Section>
 */
export function Section({ title, trailing, lead, children, className, ...rest }: SectionProps) {
  return (
    <View className={cn("flex flex-col gap-3.5 lg:gap-4.5", className)} {...rest}>
      <View className="flex flex-col">
        {/* A title keeps 144 for itself: with less, what stands beside it goes to the next line. */}
        <View className="flex flex-row flex-wrap items-center justify-between gap-x-6 gap-y-1">
          <Text variant="heading" className="min-w-36 shrink lg:text-4xl">
            {title}
          </Text>
          {trailing}
        </View>
        {lead ? <Text className="pt-1.5 text-md">{lead}</Text> : null}
      </View>
      {children}
    </View>
  );
}
