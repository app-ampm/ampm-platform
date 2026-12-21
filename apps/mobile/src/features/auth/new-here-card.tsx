import { Card, Link, Text, useSignInLayoutMode } from "@ampm/ui";

import { env } from "@/lib/env";

/** The website's contact form, where someone asks AMPM for a demo. */
const DEMO_REQUEST_URL = `${env.EXPO_PUBLIC_SITE_URL}/contact`;

/**
 * Under a client's mobile form, for someone AMPM has not met yet: there is no sign-up (A-13), so it says
 * how an account comes about and where to ask for one.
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
        AMPM opens your account after we’ve talked. Tell us about your wedding first.
      </Text>
      <Link
        href={DEMO_REQUEST_URL}
        external
        variant="standalone"
        accessibilityLabel="Ask for a demo"
      >
        Ask for a demo
      </Link>
    </Card>
  );
}
