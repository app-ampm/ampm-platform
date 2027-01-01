import { Link, Row, Text } from "@ampm/ui";

import { env } from "@/lib/env";

/** The website's contact form on its demo, which opens there and then (D-442). */
const DEMO_REQUEST_URL = `${env.EXPO_PUBLIC_SITE_URL}/contact?type=demo`;

/**
 * Under a client's sign-in, for someone AMPM has not met yet: the demo opens by itself on the website; their own account
 * is AMPM's to open (A-13).
 *
 *   <SignInLayout aside={<NewHere />} … />
 */
export function NewHere() {
  return (
    <Row gap={2} testID="new-here">
      <Text variant="bodySmall" tone="muted">
        New here?
      </Text>
      <Link
        href={DEMO_REQUEST_URL}
        external
        variant="standalone"
        accessibilityLabel="Open the demo"
      >
        Open the demo
      </Link>
    </Row>
  );
}
