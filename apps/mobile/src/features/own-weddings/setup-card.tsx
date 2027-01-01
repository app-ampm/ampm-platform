import { View } from "react-native";

import { Icon, Row, Text } from "@ampm/ui";

import { Panel } from "@/components/panel";

/** What the family will find here, a line each. */
const COMING = [
  { icon: "calendar", text: "Your functions, with their days and timings" },
  { icon: "hotel", text: "The hotel and the other venues" },
  { icon: "users", text: "Who at AMPM looks after what" },
] as const;

/**
 * The home's welcome while AMPM is still setting the wedding up (CP-20 "States"): what it is preparing,
 * and that nothing is asked of the family yet.
 */
export function SetupCard({ className }: { readonly className?: string | undefined }) {
  return (
    <Panel title="We’re getting your wedding ready" className={className} testID="wedding-setup">
      <Text className="text-md">
        Nothing to do for now. We’ll tell you when planning starts, and each of these shows here as
        it’s settled.
      </Text>
      <View role="list" className="border-b border-subtle">
        {COMING.map(({ icon, text }) => (
          <Row key={icon} gap={3.5} role="listitem" className="border-t border-subtle py-3.5">
            <Icon name={icon} tone="accent" />
            <Text weight="semibold" tone="primary" className="flex-1 text-md">
              {text}
            </Text>
          </Row>
        ))}
      </View>
    </Panel>
  );
}
