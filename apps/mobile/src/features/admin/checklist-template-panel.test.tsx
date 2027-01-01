import type { ChecklistTemplate } from "@ampm/core";

import { fireEvent, screen, waitFor, within } from "../../test/render";
import {
  failure,
  meFixture,
  ok,
  renderWithApi,
  routedFetch,
  type FetchFn,
} from "./admin.test-utils";
import { ChecklistTemplatePanel } from "./checklist-template-panel";

const PATH = "/admin/checklists/function-readiness";
const SAVED: ChecklistTemplate = {
  items: [
    { title: "Fire permit", isRequired: true, ownerName: "Hotel", minutesBefore: 2880 },
    { title: "Sound check", isRequired: true, ownerName: null, minutesBefore: 120 },
  ],
};

function templateApi(sent: unknown[], features = ["weddings", "wedding_day"], isRefused = false) {
  const answer: FetchFn = routedFetch({
    "/me": () => ok({ ...meFixture(["SA"]), features }),
    [PATH]: (init) => {
      if (init?.method !== "PUT") return ok(SAVED);
      const body: unknown = JSON.parse(String(init.body));
      sent.push(body);
      return isRefused ? failure("internal", 500) : ok(body);
    },
  });
  return answer;
}

const press = async (testID: string) => fireEvent.press(await screen.findByTestId(testID));

describe("ChecklistTemplatePanel (TW-74, D-404)", () => {
  it("is not there while the wedding day is switched off", async () => {
    await renderWithApi(<ChecklistTemplatePanel canEdit />, templateApi([], ["weddings"]));
    await waitFor(() => expect(screen.queryByTestId("checklist-template-panel")).toBeNull());
  });

  it("shows whoever reads the settings the list, with nothing to change", async () => {
    await renderWithApi(<ChecklistTemplatePanel canEdit={false} />, templateApi([]));
    expect(await screen.findByText("1. Fire permit")).toBeOnTheScreen();
    expect(screen.getByText("2 days before. Hotel")).toBeOnTheScreen();
    expect(screen.queryByTestId("template-check-add")).toBeNull();
    expect(screen.queryByTestId("template-check-0-edit")).toBeNull();
  });

  it("keeps every change in a working copy until it is saved together", async () => {
    const sent: unknown[] = [];
    await renderWithApi(<ChecklistTemplatePanel canEdit />, templateApi(sent));
    await press("template-check-1-up");
    await press("template-check-add");
    await press("template-check-done");
    expect(await screen.findByText("Say what is checked")).toBeOnTheScreen();
    await fireEvent.changeText(screen.getByTestId("template-title"), "Mehendi artists here");
    await fireEvent.changeText(screen.getByTestId("template-count"), "3");
    await press("template-check-done");
    expect(await screen.findByText("3. Mehendi artists here")).toBeOnTheScreen();
    expect(sent).toEqual([]);
    await press("template-save");
    const [permit, sound] = SAVED.items;
    const added = {
      title: "Mehendi artists here",
      isRequired: true,
      ownerName: null,
      minutesBefore: 4320,
    };
    await waitFor(() => expect(sent).toEqual([{ items: [sound, permit, added] }]));
    expect(await screen.findByText("The checks are saved")).toBeOnTheScreen();
  });

  it("puts them back as they were, and says so when a save fails", async () => {
    const sent: unknown[] = [];
    await renderWithApi(<ChecklistTemplatePanel canEdit />, templateApi(sent, undefined, true));
    await press("template-check-0-remove");
    const row = await screen.findByTestId("template-check-0");
    expect(within(row).getByText("1. Sound check")).toBeOnTheScreen();
    await press("template-discard");
    expect(await screen.findByText("1. Fire permit")).toBeOnTheScreen();
    await press("template-check-0-remove");
    await press("template-save");
    await waitFor(() => expect(sent).toHaveLength(1));
    expect(await screen.findByTestId("template-discard")).toBeOnTheScreen();
  });
});
