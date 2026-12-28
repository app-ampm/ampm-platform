import { Card, Link, Text, useSignInLayoutMode } from "@ampm/ui";

import { env } from "@/lib/env";

/** The website's contact form on its demo, which opens there and then (D-442). */
const DEMO_REQUEST_URL = `${env.EXPO_PUBLIC_SITE_URL}/contact?type=demo`;

/**
 * Under a client's sign-in, for someone AMPM has not met yet: the demo opens by itself on the website; their own account
 * is AMPM's to open (A-13).
 *
 *   <SignInLayout aside={<NewHereCard />} … />
 */
export function NewHereCard() {
  const mode = useSignInLayoutMode();
  return (
    <Card tone={mode === "phone" ? "flat" : "night"} testID="new-here">
      <Text weight="extrabold" className="text-lg">
        New here?
      </Text>
      <Text tone="muted">
        Try the demo first. Leave your mobile or email, and it opens as soon as you type our code.
      </Text>
      <Link
        href={DEMO_REQUEST_URL}
        external
        variant="standalone"
        accessibilityLabel="Open the demo"
      >
        Open the demo
      </Link>
    </Card>
  );
}
