import { useState } from "react";

import type { MeResponse } from "@ampm/core";
import { Drawer, uiCopy } from "@ampm/ui";

import { StaffMenu } from "./staff-menu";

export interface StaffRailProps {
  /** Not there yet while `/me` loads: the rail's frame is drawn, its areas and person once it answers. */
  readonly me: MeResponse | undefined;
  readonly pathname: string;
  /** Icons with short names: windows from 768 to 1199. */
  readonly collapsed: boolean;
}

/**
 * The admin workspace's menu at the left of windows 768 and wider. Folded, below 1200, it has a button
 * that opens the whole menu over the page, with the pages inside each area: every page is a press or
 * two away at any width.
 */
export function StaffRail({ me, pathname, collapsed }: StaffRailProps) {
  const [isOpen, setOpen] = useState(false);
  const close = () => setOpen(false);
  if (!collapsed)
    return <StaffMenu me={me} pathname={pathname} collapsed={false} testID="staff-rail" />;
  return (
    <>
      <StaffMenu
        me={me}
        pathname={pathname}
        collapsed
        onToggle={() => setOpen(true)}
        testID="staff-rail"
      />
      <Drawer
        open={isOpen}
        onClose={close}
        title={uiCopy.navRail.label}
        closeLabel={uiCopy.navRail.collapse}
        testID="staff-menu"
      >
        <StaffMenu
          me={me}
          pathname={pathname}
          collapsed={false}
          onToggle={close}
          onChosen={close}
          testID="staff-menu-rail"
        />
      </Drawer>
    </>
  );
}
