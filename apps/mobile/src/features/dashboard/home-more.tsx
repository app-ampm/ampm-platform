import type { Href } from "expo-router";

import { Button } from "@ampm/ui";

import { usePageLink } from "@/navigation/use-page-link";

export interface HomeMoreProps {
  readonly label: string;
  readonly href: Href;
  readonly testID: string;
}

/**
 * The way to all of it, at the right of the title of one part of the home.
 *
 *   <HomeMore label="Calendar" href={CALENDAR_HREF} testID="home-ahead-all" />
 */
export function HomeMore({ label, href, testID }: HomeMoreProps) {
  const link = usePageLink();
  return (
    <Button variant="link" size="sm" {...link(href)} className="min-w-touch" testID={testID}>
      {label}
    </Button>
  );
}
