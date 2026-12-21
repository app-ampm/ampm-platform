import { useState } from "react";

import { useStaffAccess } from "@ampm/api-client";
import { Button } from "@ampm/ui";

import { DemoHotelsSheet } from "./demo-hotels-sheet";

/**
 * The Hotels list's way to the demo set (TW-21, D-207), on glass, with its sheet: every staff reader of the
 * catalogue sees the set, and a role that may edit hotel profiles changes it.
 *
 *   <DemoHotelsButton />
 */
export function DemoHotelsButton() {
  const [open, setOpen] = useState(false);
  const canEdit = useStaffAccess().can("hotels.hotel_profiles_client_fields.update");
  return (
    <>
      <Button
        variant="night"
        size="sm"
        icon="sparkles"
        onPress={() => setOpen(true)}
        testID="hotel-demo-link"
      >
        Demo hotels
      </Button>
      <DemoHotelsSheet open={open} canEdit={canEdit} onClose={() => setOpen(false)} />
    </>
  );
}
