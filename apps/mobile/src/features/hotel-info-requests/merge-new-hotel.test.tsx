import { useState } from "react";

import type { HotelReviewDraft } from "@ampm/core";
import { formRound } from "@ampm/ui/testing";

import { fireEvent, screen, waitFor, within } from "../../test/render";
import { destinationViewFixture } from "../hotels-admin/hotels-admin.test-utils";
import {
  destinationListItemFixture,
  ok,
  renderWithApi,
  routedFetch,
  staffMeFixture,
} from "./info-requests.test-utils";
import { NewHotelFields, type NewHotelFieldsProps } from "./merge-new-hotel";
import { newPlaceBody } from "./merge-new-hotel.model";
import { MERGE_REVIEW_COPY } from "./merge-review-copy";
import { mergeItemFixture, mergePreviewFixture } from "./merge-review.test-utils";
import type { MergeTyping } from "./use-merge-review";

jest.mock("react-native/Libraries/Utilities/useWindowDimensions", () => ({
  __esModule: true,
  default: () => ({ width: 1280, height: 900, scale: 2, fontScale: 1 }),
}));

/*
 * A new hotel's place at the merge review (D-281): an invite may name none, so the reviewer chooses it
 * here, told where the hotel says it is, or adds the hotel's city as a new draft place when the role may.
 * Synthetic data only.
 */

const COPY = MERGE_REVIEW_COPY;
const LISTED = destinationListItemFixture();
const ADDED_ID = "018f0000-0000-7000-8000-0000000c0099";
const PREVIEW = mergePreviewFixture({
  hotelId: null,
  hotelStatus: null,
  items: [
    mergeItemFixture({ key: "field:city", field: "city", current: null, incoming: " Jaisalmer " }),
    mergeItemFixture({ key: "field:state", field: "state", current: null, incoming: "Rajasthan" }),
  ],
  draft: { decisions: {}, verify: [] },
});

interface Rendered {
  readonly drafts: HotelReviewDraft[];
  readonly created: unknown[];
}

/** The fields with what is typed held above them, as the page holds it. */
function HeldFields(props: Omit<NewHotelFieldsProps, "typing" | "onType">) {
  const [typing, setTyping] = useState<MergeTyping>({});
  const type = (next: MergeTyping): void => setTyping((now) => ({ ...now, ...next }));
  return <NewHotelFields {...props} typing={typing} onType={type} />;
}

/** Renders the fields for a role, the invite naming `proposed` (null: none), recording each draft and add. */
async function renderFields(
  roles: ReturnType<typeof staffMeFixture>["roles"],
  proposed: string | null = null,
): Promise<Rendered> {
  const rendered: Rendered = { drafts: [], created: [] };
  await renderWithApi(
    <HeldFields
      preview={PREVIEW}
      proposedDestinationId={proposed}
      saving={false}
      onDraft={(next) => rendered.drafts.push(next)}
    />,
    routedFetch({
      "/me": () => ok(staffMeFixture(roles)),
      "/hotels-admin/destinations": (init) => {
        if (init?.method !== "POST") return ok({ items: [LISTED] });
        rendered.created.push(JSON.parse(String(init.body)));
        return ok(destinationViewFixture({ id: ADDED_ID, name: "Jaisalmer", status: "draft" }));
      },
    }),
  );
  return rendered;
}

describe("NewHotelFields (D-281)", () => {
  it("asks for the place the invite left out, saying where the hotel says it is", async () => {
    const rendered = await renderFields(["HT"]);
    expect(await screen.findByText(COPY.hotelSays("Jaisalmer, Rajasthan"))).toBeOnTheScreen();
    expect(screen.getByTestId("merge-destination")).toHaveProp(
      "accessibilityLabel",
      `${COPY.destinationLabel}: ${COPY.destinationPlaceholder}`,
    );
    await fireEvent.press(screen.getByTestId("merge-destination"));
    await fireEvent.press(await screen.findByTestId(`merge-destination-option-${LISTED.id}`));
    expect(rendered.drafts).toEqual([
      { decisions: {}, verify: [], newHotel: { destinationId: LISTED.id } },
    ]);
  });

  it("adds the hotel's city as a new draft place, then chooses it", async () => {
    const rendered = await renderFields(["HT"]);
    await fireEvent.press(await screen.findByTestId("merge-add-place"));
    const name = screen.getByTestId("merge-new-place-name");
    expect(name).toHaveProp("value", "Jaisalmer");
    // Together above a phone's keyboard.
    expect(within(formRound(name)).getByTestId("merge-new-place-submit")).toBeOnTheScreen();
    await fireEvent.press(screen.getByTestId("merge-new-place-submit"));
    await waitFor(() => expect(rendered.drafts).toHaveLength(1));
    expect(rendered.created).toEqual([
      {
        name: "Jaisalmer",
        state: "Rajasthan",
        country: "India",
        status: "draft",
        publicVisible: false,
      },
    ]);
    expect(rendered.drafts[0]?.newHotel).toEqual({ destinationId: ADDED_ID });
  });

  it("offers no new place to a role that may not add one, nor once a place is chosen", async () => {
    await renderFields(["SM"]);
    expect(await screen.findByTestId("merge-destination")).toBeOnTheScreen();
    expect(screen.queryByTestId("merge-add-place")).toBeNull();
  });

  it("keeps the place the invite named, offering nothing to add", async () => {
    await renderFields(["HT"], LISTED.id);
    await waitFor(() =>
      expect(screen.getByTestId("merge-destination")).toHaveProp(
        "accessibilityLabel",
        `${COPY.destinationLabel}: ${LISTED.name}, ${LISTED.state}`,
      ),
    );
    expect(screen.queryByTestId("merge-add-place")).toBeNull();
  });
});

describe("newPlaceBody", () => {
  it("adds a trimmed draft place off the website, its state the hotel's or none", () => {
    const stateless = mergePreviewFixture({ items: [] });
    expect(newPlaceBody(stateless, "  Hill Town ")).toEqual({
      name: "Hill Town",
      state: null,
      country: "India",
      status: "draft",
      publicVisible: false,
    });
  });
});
