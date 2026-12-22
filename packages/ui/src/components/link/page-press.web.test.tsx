import type { ReactElement } from "react";
import { Linking } from "react-native";

import { byRole, clickOn, pressKey, renderOnWeb } from "../../test/web";
import { Button } from "../button";
import { Callout } from "../callout";
import { Card } from "../card";
import { DataTable } from "../data-table";
import { ListItem } from "../list-item";
import { SegmentedControl } from "../segmented-control";
import { TabBar } from "../tab-bar";
import { Text } from "../text";
import { Link } from "./link";

const LEADS = "/leads";
const open = jest.fn();

/** Every part that opens a page, each opening Leads. */
const PARTS: readonly (readonly [name: string, role: string, part: ReactElement])[] = [
  [
    "Card",
    "link",
    <Card key="card" href={LEADS} onPress={open}>
      <Text>Leads</Text>
    </Card>,
  ],
  ["ListItem", "link", <ListItem key="row" title="Leads" href={LEADS} onPress={open} />],
  [
    "Button",
    "link",
    <Button key="button" href={LEADS} onPress={open}>
      Leads
    </Button>,
  ],
  [
    "Callout's action",
    "link",
    <Callout key="callout" kind="info" action={{ label: "Leads", href: LEADS, onPress: open }} />,
  ],
  [
    "DataTable's row",
    "link",
    <DataTable
      key="table"
      columns={[{ key: "name", header: "Name", render: (row: string) => <Text>{row}</Text> }]}
      rows={["Leads"]}
      keyExtractor={(row) => row}
      rowLink={() => ({ href: LEADS, onPress: open })}
    />,
  ],
  [
    "TabBar's tab",
    "tab",
    <TabBar
      key="tabs"
      items={[{ key: "leads", label: "Leads", icon: "contact", href: LEADS }]}
      activeKey=""
      onSelect={open}
    />,
  ],
  [
    "SegmentedControl's page",
    "tab",
    <SegmentedControl
      key="segments"
      variant="nav"
      accessibilityLabel="Pages"
      options={[{ value: "leads", label: "Leads", href: LEADS }]}
      value=""
      onChange={open}
    />,
  ],
];

beforeEach(() => open.mockClear());

describe("what opens a page, in a browser", () => {
  it.each(PARTS)("%s is a real link", async (_name, role, part) => {
    const { container } = await renderOnWeb(part);
    const link = byRole(container, role);
    expect(link.tagName).toBe("A");
    expect(link.getAttribute("href")).toBe(LEADS);

    expect((await clickOn(link, { metaKey: true })).defaultPrevented).toBe(false);
    expect(open).not.toHaveBeenCalled();

    expect((await clickOn(link)).defaultPrevented).toBe(true);
    expect(open).toHaveBeenCalledTimes(1);
  });

  it("is a button where it opens none, and where it is off just now", async () => {
    const { container, rerender } = await renderOnWeb(<Button onPress={open}>Save</Button>);
    expect(byRole(container, "button").tagName).toBe("BUTTON");
    await rerender(
      <Button href={LEADS} onPress={open} disabled>
        Opens once saved
      </Button>,
    );
    expect(byRole(container, "button").hasAttribute("href")).toBe(false);
  });

  it("writes an address with its parameters filled in", async () => {
    const href = { pathname: "/hotels/[id]", params: { id: "h 1", from: "saved" } };
    const { container } = await renderOnWeb(<ListItem title="Hotel" href={href} onPress={open} />);
    expect(byRole(container, "link").getAttribute("href")).toBe("/hotels/h%201?from=saved");
  });

  it("opens a tab once with Space, as with Enter", async () => {
    const { container } = await renderOnWeb(
      <TabBar
        items={[{ key: "leads", label: "Leads", icon: "contact", href: LEADS }]}
        activeKey=""
        onSelect={open}
      />,
    );
    await pressKey(byRole(container, "tab"), " ");
    expect(open).toHaveBeenCalledTimes(1);
  });

  it("gives a link out of AMPM its address too", async () => {
    const openURL = jest.spyOn(Linking, "openURL").mockResolvedValue(undefined);
    const { container } = await renderOnWeb(
      <Link href="https://example.com/privacy" external>
        Privacy
      </Link>,
    );
    const link = byRole(container, "link");
    expect(link.getAttribute("href")).toBe("https://example.com/privacy");
    expect((await clickOn(link)).defaultPrevented).toBe(true);
    expect(openURL).toHaveBeenCalledWith("https://example.com/privacy");
    openURL.mockRestore();
  });
});
