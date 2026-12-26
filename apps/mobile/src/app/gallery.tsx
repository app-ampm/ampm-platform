import { Link, Row } from "@ampm/ui";

import { Gallery } from "@/areas/shared";
import { NotFoundScreen } from "@/navigation/not-found-screen";
import { showsTrialScreens } from "@/navigation/trial-screens";

/**
 * The component gallery (the bootstrap showcase); reachable from the sign-in screen. Its shortcut sits
 * in the Screen's sticky footer, which keeps it clear of the home indicator and keeps room for
 * it at the end of the scroll, so it never covers the last stories. Not found in a production build
 * (D-247).
 */
export default function GalleryRoute() {
  if (!showsTrialScreens()) return <NotFoundScreen />;
  return (
    <Gallery
      footer={
        <Row gap={2} justify="end">
          <Link href="/account" variant="nav" className="px-3">
            Account
          </Link>
        </Row>
      }
    />
  );
}
