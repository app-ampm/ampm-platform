import { Card, cn, Icon, Row, Stack, Text } from "@ampm/ui";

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
    <Card tone="paper" className={cn("gap-4", className)} testID="wedding-setup">
      <Stack gap={1.5}>
        <Text variant="heading" accessibilityRole="header">
          We’re getting your wedding ready
        </Text>
        <Text tone="muted">
          Nothing to do for now. We’ll tell you when planning starts, and each of these shows here
          as it’s settled.
        </Text>
      </Stack>
      <Stack gap={2}>
        {COMING.map(({ icon, text }) => (
          <Row key={icon} gap={3}>
            <Icon name={icon} />
            <Text weight="semibold" className="flex-1">
              {text}
            </Text>
          </Row>
        ))}
      </Stack>
    </Card>
  );
}
