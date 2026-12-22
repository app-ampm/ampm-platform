import { allByRole, clickOn, renderOnWeb } from "../../test/web";
import { NavRail } from "./nav-rail";
import type { NavRailItem } from "./nav-rail-item";

const AREAS: NavRailItem[] = [
  { key: "home", label: "Home", icon: "home", href: "/home" },
  {
    key: "leads",
    label: "Leads and clients",
    icon: "contact",
    href: "/leads",
    pages: [
      { key: "/leads", label: "Leads", href: "/leads" },
      { key: "/leads/accounts", label: "Client accounts", href: "/leads/accounts" },
    ],
  },
];

async function menu() {
  const onSelect = jest.fn();
  const onSelectPage = jest.fn();
  const { container } = await renderOnWeb(
    <NavRail
      items={AREAS}
      activeKey="leads"
      onSelect={onSelect}
      activePageKey="/leads"
      onSelectPage={onSelectPage}
    />,
  );
  const link = (name: string) => {
    const found = allByRole(container, "link").find(
      (each) => each.getAttribute("aria-label") === name,
    );
    if (!found) throw new Error(`no link "${name}"`);
    return found;
  };
  return { link, onSelect, onSelectPage };
}

// The audit of 22 December 2026: nothing in the menu could be opened in a new tab or copied.
describe("NavRail's areas and pages as links", () => {
  it("gives every area and page its address", async () => {
    const { link } = await menu();
    expect(link("Home").tagName).toBe("A");
    expect(link("Home").getAttribute("href")).toBe("/home");
    expect(link("Client accounts").getAttribute("href")).toBe("/leads/accounts");
    expect(link("Leads and clients").getAttribute("aria-current")).toBe("page");
  });

  it("leaves a plain press to the app, without loading the page again", async () => {
    const { link, onSelect, onSelectPage } = await menu();
    expect((await clickOn(link("Home"))).defaultPrevented).toBe(true);
    expect(onSelect).toHaveBeenCalledWith("home");
    expect((await clickOn(link("Client accounts"))).defaultPrevented).toBe(true);
    expect(onSelectPage).toHaveBeenCalledWith("/leads/accounts");
  });

  it.each([{ metaKey: true }, { ctrlKey: true }, { shiftKey: true }])(
    "leaves a press with %o to the browser, which opens it elsewhere",
    async (keys) => {
      const { link, onSelect } = await menu();
      expect((await clickOn(link("Home"), keys)).defaultPrevented).toBe(false);
      expect(onSelect).not.toHaveBeenCalled();
    },
  );
});
