import type { FunctionTypeView } from "@ampm/core";

import { fireEvent, screen, waitFor } from "../../test/render";
import {
  failure,
  meFixture,
  ok,
  renderWithApi,
  routedFetch,
  type FetchFn,
} from "./admin.test-utils";
import { FunctionTypesPanel } from "./function-types-panel";

const PATH = "/projects-admin/function-types";
const HALDI: FunctionTypeView = {
  id: "018f0000-0000-7000-8000-0000000e0001",
  key: "haldi",
  name: "Haldi",
  sortOrder: 1,
  isActive: true,
};
const POOL: FunctionTypeView = {
  ...HALDI,
  id: "018f0000-0000-7000-8000-0000000e0002",
  key: "pool_party",
  name: "Pool party",
  sortOrder: 2,
  isActive: false,
};

interface Sent {
  readonly method: string | undefined;
  readonly body: unknown;
}

/** The list and its two writes; `features` as `/me` says them. */
function kindsApi(sent: Sent[], features = ["weddings"], isDown = false): FetchFn {
  const write = (answer: FunctionTypeView) => (init: RequestInit | undefined) => {
    sent.push({ method: init?.method, body: JSON.parse(String(init?.body ?? "null")) });
    return ok(answer);
  };
  return routedFetch({
    "/me": () => ok({ ...meFixture(["SA"]), features }),
    [PATH]: (init) => {
      if (isDown) return failure("internal", 500);
      const isWrite = init?.method === "POST";
      return isWrite ? write({ ...HALDI, name: "Cocktails" })(init) : ok({ items: [HALDI, POOL] });
    },
    [`${PATH}/${HALDI.id}`]: write({ ...HALDI, name: "Pithi" }),
  });
}

describe("FunctionTypesPanel (TW-93, D-344)", () => {
  it("shows every kind, saying which is no longer offered", async () => {
    await renderWithApi(<FunctionTypesPanel canEdit />, kindsApi([]));
    expect(await screen.findByRole("button", { name: "Haldi" })).toBeOnTheScreen();
    expect(screen.getByLabelText("Pool party, no longer offered")).toBeOnTheScreen();
    expect(screen.getByText(/^A dashed one is no longer offered/)).toBeOnTheScreen();
  });

  it("adds one, once it has a name", async () => {
    const sent: Sent[] = [];
    await renderWithApi(<FunctionTypesPanel canEdit />, kindsApi(sent));
    await fireEvent.press(await screen.findByTestId("function-type-add"));
    await fireEvent.press(screen.getByTestId("function-type-save"));
    expect(screen.getByText("Give it a name of 2 to 80 letters")).toBeOnTheScreen();
    await fireEvent.changeText(screen.getByTestId("function-type-name"), "Cocktails");
    await fireEvent.press(screen.getByTestId("function-type-save"));
    await waitFor(() => expect(sent).toEqual([{ method: "POST", body: { name: "Cocktails" } }]));
    expect(await screen.findByText("Cocktails is added")).toBeOnTheScreen();
  });

  it("renames one, or stops offering it", async () => {
    const sent: Sent[] = [];
    await renderWithApi(<FunctionTypesPanel canEdit />, kindsApi(sent));
    await fireEvent.press(await screen.findByTestId("function-type-haldi"));
    await fireEvent.changeText(screen.getByTestId("function-type-name"), "Pithi");
    await fireEvent.press(screen.getByTestId("function-type-active"));
    await fireEvent.press(screen.getByTestId("function-type-save"));
    await waitFor(() =>
      expect(sent).toEqual([{ method: "PATCH", body: { name: "Pithi", isActive: false } }]),
    );
  });

  it("only shows them to somebody who can't change them", async () => {
    await renderWithApi(<FunctionTypesPanel canEdit={false} />, kindsApi([]));
    expect(await screen.findByText("Haldi")).toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: "Haldi" })).toBeNull();
    expect(screen.queryByTestId("function-type-add")).toBeNull();
  });

  it("says when the list doesn't open, and asks nothing while weddings are off", async () => {
    const view = await renderWithApi(
      <FunctionTypesPanel canEdit />,
      kindsApi([], ["weddings"], true),
    );
    expect(await screen.findByText("We couldn’t open this list")).toBeOnTheScreen();
    await view.unmount();
    await renderWithApi(<FunctionTypesPanel canEdit />, kindsApi([], []));
    await waitFor(() => expect(screen.queryByText("Kinds of function")).toBeNull());
  });
});
