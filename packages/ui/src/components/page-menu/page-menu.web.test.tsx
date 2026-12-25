import { allByRole, clickOn, renderOnWeb } from "../../test/web";
import { PageChips } from "./page-chips";
import { PageList } from "./page-list";
import type { PageMenuItem } from "./page-menu.types";

const PAGES: PageMenuItem[] = [
  { key: "/leads", label: "Leads", href: "/leads" },
  { key: "/leads/accounts", label: "Client accounts", href: "/leads/accounts" },
];

// In a browser every page is a real link: a new tab, a copied address. A plain press stays the app's.
describe.each([
  ["the list", PageList],
  ["the row", PageChips],
])("%s on the web", (_name, Pages) => {
  it("lists links, and marks the page that shows", async () => {
    const onSelect = jest.fn();
    const { container } = await renderOnWeb(
      <Pages place="Clients" pages={PAGES} activeKey="/leads" onSelect={onSelect} />,
    );
    expect(container.querySelector("nav")?.getAttribute("aria-label")).toBe("Pages of Clients");
    const [leads, accounts] = allByRole(container, "link");
    expect(leads?.getAttribute("aria-current")).toBe("page");
    expect(accounts?.getAttribute("aria-current")).toBeNull();
    expect(accounts?.getAttribute("href")).toBe("/leads/accounts");
    if (accounts) await clickOn(accounts);
    expect(onSelect).toHaveBeenCalledWith("/leads/accounts");
  });
});
