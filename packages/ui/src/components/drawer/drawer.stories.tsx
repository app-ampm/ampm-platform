import { useState } from "react";

import { defineStories } from "../../stories/define";
import { Button } from "../button";
import { NavRail, type NavRailItem } from "../nav-rail";
import { Text } from "../text";
import { Drawer } from "./drawer";

const AREAS: NavRailItem[] = [
  { key: "home", label: "Home", icon: "home" },
  { key: "enquiries", label: "Enquiries", icon: "clipboard", badge: 7 },
  { key: "hotels", label: "Hotels", icon: "hotel", startsGroup: true },
];

/** The whole menu, opened over the page as the folded rail opens it. */
function MenuDrawerDemo() {
  const [open, setOpen] = useState(false);
  const [area, setArea] = useState("home");
  const close = () => setOpen(false);
  return (
    <>
      <Button variant="secondary" icon="menu" onPress={() => setOpen(true)}>
        Open the menu
      </Button>
      <Drawer open={open} onClose={close} title="Menu">
        <NavRail
          header={<Text variant="wordmark">AMPM</Text>}
          items={AREAS}
          activeKey={area}
          onSelect={(key) => {
            setArea(key);
            close();
          }}
          onToggleCollapsed={close}
          className="flex-1"
        />
      </Drawer>
    </>
  );
}

export const stories = defineStories({
  title: "Drawer",
  stories: [{ name: "The whole menu over the page", render: () => <MenuDrawerDemo /> }],
});
