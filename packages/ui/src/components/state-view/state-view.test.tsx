import { Platform } from "react-native";

import { uiCopy } from "../../copy";
import { spyOnAnnounce } from "../../test/announce";
import { classes, fireEvent, renderWithProviders, screen } from "../../test/render";
import { EmptyState } from "../empty-state";
import { ErrorState } from "../error-state";
import { OfflineState } from "../offline-state";
import { StateView } from "./state-view";

/** The picture is decoration, so screen readers skip it. */
const HIDDEN = { includeHiddenElements: true } as const;

interface Region {
  readonly prop: "accessibilityRole" | "accessibilityLiveRegion";
  readonly value: string;
}
const ALERT: Region = { prop: "accessibilityRole", value: "alert" };
const LIVE_REGION: Region = { prop: "accessibilityLiveRegion", value: "polite" };

/**
 * The nearest element at or above the text that is the alert or live region. Walked by hand: the
 * group is a plain View, not an accessibility element (that would merge the heading into one
 * VoiceOver element), so getByRole does not match it.
 */
function regionAround(text: string, { prop, value }: Region) {
  let node: ReturnType<typeof screen.getByText> | null = screen.getByText(text);
  while (node && node.props[prop] !== value) node = node.parent;
  return node;
}

describe("state views", () => {
  it("draws the state on a panel, from the left, under a large icon", async () => {
    await renderWithProviders(
      <StateView
        icon="lock"
        title="Finance isn't part of your role"
        description="Ask a Super Admin."
        testID="state"
      />,
    );
    const panel = classes(screen.getByTestId("state").props.className);
    expect(panel).toEqual(
      expect.arrayContaining(["on-night", "bg-surface-elevated", "p-6", "items-start", "gap-3"]),
    );
    expect(
      screen.getByRole("header", { name: "Finance isn't part of your role" }),
    ).toBeOnTheScreen();
    expect(screen.getByText("Ask a Super Admin.")).toBeOnTheScreen();
  });

  it("marks an empty list with a small gold icon: one for nothing yet, one for no match", async () => {
    const { rerender } = await renderWithProviders(<EmptyState title="No requests yet" />);
    expect(screen.getByTestId("state-icon-inbox", HIDDEN)).toBeOnTheScreen();
    await rerender(<EmptyState reason="noMatch" title="No hotels like that" />);
    expect(screen.getByTestId("state-icon-filter", HIDDEN)).toBeOnTheScreen();
    await rerender(<EmptyState icon="lock" title="Finance isn't part of your role" />);
    expect(screen.getByTestId("state-icon-lock", HIDDEN)).toBeOnTheScreen();
    expect(screen.queryByTestId("state-icon-inbox", HIDDEN)).toBeNull();
  });

  it("offers a second, quieter way forward beside the first", async () => {
    const onClear = jest.fn();
    await renderWithProviders(
      <EmptyState
        reason="noMatch"
        title="No hotels like that"
        action={{ label: "Show those two", onPress: jest.fn() }}
        secondaryAction={{ label: "Clear filters", onPress: onClear }}
      />,
    );
    const first = classes(screen.getByRole("button", { name: "Show those two" }).props.className);
    // Outlined, or it could not be told from the panel it stands on.
    expect(first).toContain("border-strong");
    await fireEvent.press(screen.getByRole("button", { name: "Clear filters" }));
    expect(onClear).toHaveBeenCalledTimes(1);
  });

  it("takes the card it is told: a panel by default, flat inside another card", async () => {
    const card = () => classes(screen.getByTestId("state").props.className);
    await renderWithProviders(<StateView icon="inbox" title="Nothing yet" testID="state" />);
    expect(card()).toEqual(expect.arrayContaining(["on-night", "bg-surface-elevated"]));
    await renderWithProviders(
      <StateView icon="inbox" title="Nothing yet" tone="flat" testID="state" />,
    );
    expect(card()).toContain("bg-surface-inset");
    await renderWithProviders(
      <StateView icon="inbox" title="Nothing yet" tone="night" testID="state" />,
    );
    expect(card()).toContain("on-night");
  });

  it("keeps the action plain unless the screen makes it its gold primary", async () => {
    const onPress = jest.fn();
    await renderWithProviders(
      <StateView icon="inbox" title="No requests" action={{ label: "New request", onPress }} />,
    );
    expect(
      classes(screen.getByRole("button", { name: "New request" }).props.className),
    ).not.toContain("bg-brand");
    await renderWithProviders(
      <StateView
        icon="inbox"
        title="No requests"
        action={{ label: "Add hotel", onPress, variant: "primary" }}
      />,
    );
    expect(classes(screen.getByRole("button", { name: "Add hotel" }).props.className)).toContain(
      "bg-brand",
    );
  });

  // It is AMPM's side that failed, not something the person did wrong: no red.
  it("draws an error and no signal in the text's own colour, never as an alarm", async () => {
    await renderWithProviders(<ErrorState />);
    expect(JSON.stringify(screen.toJSON())).not.toContain("text-alert");
    await renderWithProviders(<OfflineState />);
    expect(JSON.stringify(screen.toJSON())).not.toContain("text-alert");
  });

  it("renders an empty state with its action", async () => {
    const onPress = jest.fn();
    await renderWithProviders(
      <EmptyState
        title="No requests yet"
        description="They appear here."
        action={{ label: "New request", onPress }}
      />,
    );
    expect(screen.getByRole("header", { name: "No requests yet" })).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole("button", { name: "New request" }));
    expect(onPress).toHaveBeenCalled();
  });

  it("renders the error state as an alert with a retry", async () => {
    const onRetry = jest.fn();
    await renderWithProviders(<ErrorState onRetry={onRetry} />);
    expect(regionAround(uiCopy.error.title, ALERT)).not.toBeNull();
    await fireEvent.press(screen.getByRole("button", { name: uiCopy.retry }));
    expect(onRetry).toHaveBeenCalled();
  });

  it("renders the offline state with the default copy", async () => {
    await renderWithProviders(<OfflineState />);
    expect(screen.getByText(uiCopy.offline.title)).toBeOnTheScreen();
    expect(screen.queryByRole("button")).toBeNull();
  });

  describe("announcements", () => {
    let announce: jest.SpyInstance;
    beforeEach(() => {
      announce = spyOnAnnounce();
    });
    afterEach(() => jest.restoreAllMocks());

    // Once only: a second announcer on the same surface would make VoiceOver say it twice.
    it("announces the error state on iOS, once", async () => {
      await renderWithProviders(<ErrorState />);
      expect(announce).toHaveBeenCalledTimes(1);
      expect(announce).toHaveBeenCalledWith(`${uiCopy.error.title}. ${uiCopy.error.description}`, {
        queue: true,
      });
    });

    // Once, and politely: being offline is a state to know about, not an alert.
    it("announces the offline state on iOS, once and without an alert", async () => {
      await renderWithProviders(<OfflineState />);
      expect(announce).toHaveBeenCalledTimes(1);
      expect(announce).toHaveBeenCalledWith(
        `${uiCopy.offline.title}. ${uiCopy.offline.description}`,
        { queue: true },
      );
      expect(regionAround(uiCopy.offline.title, ALERT)).toBeNull();
      expect(regionAround(uiCopy.offline.description, ALERT)).toBeNull();
    });

    // Announcing (ui.md) a surface hidden from VoiceOver makes it speak what the user cannot reach.
    it("keeps a hidden error state and a hidden offline state silent", async () => {
      await renderWithProviders(<ErrorState accessibilityElementsHidden />);
      await renderWithProviders(<OfflineState style={{ display: "none" }} />);
      await renderWithProviders(<ErrorState aria-hidden />);
      await renderWithProviders(<ErrorState className="hidden" />);
      await renderWithProviders(<OfflineState className="hidden" />);
      expect(announce).not.toHaveBeenCalled();
    });

    it("keeps the empty state silent", async () => {
      await renderWithProviders(
        <EmptyState title="No requests yet" description="They appear here." />,
      );
      expect(announce).not.toHaveBeenCalled();
    });

    // iOS speaks the title and the description (useAnnounce), so the web alert and the Android
    // live region must cover both too, or each platform says something different.
    it("puts the title and the description in the alert", async () => {
      await renderWithProviders(<ErrorState />);
      const alert = regionAround(uiCopy.error.title, ALERT);
      expect(alert).not.toBeNull();
      expect(regionAround(uiCopy.error.description, ALERT)).toBe(alert);
    });

    it("still alerts with the title when there is no description", async () => {
      await renderWithProviders(<StateView icon="alert-triangle" title="Upload failed" announce />);
      expect(regionAround("Upload failed", ALERT)).not.toBeNull();
    });

    it("gives the error a live region on Android over its title and description", async () => {
      jest.replaceProperty(Platform, "OS", "android");
      await renderWithProviders(<ErrorState />);
      expect(announce).not.toHaveBeenCalled();
      const region = regionAround(uiCopy.error.title, LIVE_REGION);
      expect(region).not.toBeNull();
      expect(regionAround(uiCopy.error.description, LIVE_REGION)).toBe(region);
    });
  });
});
