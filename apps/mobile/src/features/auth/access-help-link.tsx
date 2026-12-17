import { Link } from "@ampm/ui";

import { env } from "@/lib/env";

/** AUTH-04's page on the public website, where the site's bot check runs (D-230). */
export const ACCESS_HELP_URL = `${env.EXPO_PUBLIC_SITE_URL}/access-help`;

/**
 * "Need access? Contact AMPM" under either sign-in card (AUTH-01, AUTH-04): opens the website's
 * access-help form in the browser, which sends the request to Sales. Nothing here reads or reveals an
 * account.
 *
 *   <SignInLayout aside={<AccessHelpLink />} … />
 */
export function AccessHelpLink() {
  return (
    <Link
      href={ACCESS_HELP_URL}
      external
      variant="standalone"
      tone="body"
      className="self-center"
      accessibilityLabel="Need access? Contact AMPM"
    >
      Need access? Contact AMPM
    </Link>
  );
}
