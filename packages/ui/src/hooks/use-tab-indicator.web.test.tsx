import { useEffect } from "react";
import { View } from "react-native";

import { act, allByRole, renderOnWeb } from "../test/web";
import { fakeLayout, reportLayout } from "../test/web-layout";
import { useTabIndicator } from "./use-tab-indicator";

/*
 * Where the browser puts the selection mark. A browser reports an element that changes size, never one
 * that only moves, so a tab pushed along by another is reported by nobody: the mark must look again.
 */

const GAP = 8;
/** jsdom lays nothing out: a tab is 10 wide per letter of its label, GAP after the tab before it. */
const widthOf = (node: Element): number => (node.getAttribute("aria-label") ?? "").length * 10;

function leftOf(node: Element): number {
  const before = node.previousElementSibling;
  if (!before || before.getAttribute("role") !== "tab") return 0;
  return leftOf(before) + widthOf(before) + GAP;
}

interface Tab {
  readonly key: string;
  readonly label: string;
}

const OVERVIEW: Tab = { key: "overview", label: "Overview" };
const DOCUMENTS: Tab = { key: "documents", label: "Documents" };
const MEDIA: Tab = { key: "media", label: "Media" };

/** Where the mark is and how wide, as the row last drew it. */
const mark = { x: Number.NaN, width: Number.NaN };

/** A row open on Media. */
function RecordTabs({ tabs }: { readonly tabs: readonly Tab[] }) {
  const { translateX, width, onTabLayout } = useTabIndicator(
    MEDIA.key,
    tabs.map((tab) => tab.key),
  );
  useEffect(() => {
    const listener = translateX.addListener(({ value }) => {
      mark.x = value;
    });
    return () => translateX.removeListener(listener);
  }, [translateX]);
  useEffect(() => {
    mark.width = width;
  }, [width]);
  return (
    <View>
      {tabs.map(({ key, label }) => (
        <View
          key={key}
          role="tab"
          aria-label={label}
          onLayout={(event) => onTabLayout(key, event)}
        />
      ))}
    </View>
  );
}

/** Longer than the slide (200 ms), so the mark has arrived. */
const arrive = () => act(async () => new Promise((resolve) => setTimeout(resolve, 400)));

describe("the selection mark in the browser", () => {
  beforeAll(() => fakeLayout({ widthOf, leftOf }));

  it("follows the open tab when a tab appears before it", async () => {
    const { container, rerender } = await renderOnWeb(<RecordTabs tabs={[OVERVIEW, MEDIA]} />);
    await reportLayout(allByRole(container, "tab"));
    expect(mark).toEqual({ x: 88, width: 50 });

    // The person's grants arrive and open Documents: the browser reports the new tab alone.
    await rerender(<RecordTabs tabs={[OVERVIEW, DOCUMENTS, MEDIA]} />);
    await reportLayout(allByRole(container, "tab").slice(1, 2));
    await arrive();
    expect(mark).toEqual({ x: 186, width: 50 });
  });

  it("follows the open tab when a tab before it goes, which the browser never reports", async () => {
    const { container, rerender } = await renderOnWeb(
      <RecordTabs tabs={[OVERVIEW, DOCUMENTS, MEDIA]} />,
    );
    await reportLayout(allByRole(container, "tab"));
    expect(mark).toEqual({ x: 186, width: 50 });
    await rerender(<RecordTabs tabs={[OVERVIEW, MEDIA]} />);
    await arrive();
    expect(mark).toEqual({ x: 88, width: 50 });
  });

  it("follows the open tab when a count widens a tab before it", async () => {
    const { container, rerender } = await renderOnWeb(<RecordTabs tabs={[OVERVIEW, MEDIA]} />);
    await reportLayout(allByRole(container, "tab"));
    await rerender(<RecordTabs tabs={[{ ...OVERVIEW, label: "Overview, 12" }, MEDIA]} />);
    await reportLayout(allByRole(container, "tab").slice(0, 1));
    await arrive();
    expect(mark).toEqual({ x: 128, width: 50 });
  });
});
