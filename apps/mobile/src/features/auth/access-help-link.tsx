import { Link } from "@ampm/ui";

import { env } from "@/lib/env";

/** AUTH-04's page on the public website, where the site's bot check runs (D-230). */
export const ACCESS_HELP_URL = `${env.EXPO_PUBLIC_SITE_URL}/access-help`;

export interface AccessHelpLinkProps {
  /** What the person is stuck on: "Can't sign in?", "No code? Contact AMPM". */
  readonly label: string;
  readonly className?: string;
}

/**
 * Help under every sign-in form (AUTH-01, AUTH-04): opens the website's access-help form in the browser,
 * which sends the request to Sales. Nothing here reads or reveals an account.
 *
 *   <SignInLayout aside={<AccessHelpLink label="No code? Contact AMPM" />} … />
 */
export function AccessHelpLink({ label, className }: AccessHelpLinkProps) {
  return (
    <Link
      href={ACCESS_HELP_URL}
      external
      variant="standalone"
      accessibilityLabel={label}
      {...(className ? { className } : {})}
    >
      {label}
    </Link>
  );
}
