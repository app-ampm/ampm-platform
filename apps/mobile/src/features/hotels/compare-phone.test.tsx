import { ApiProvider } from "@ampm/api-client";
import type { HotelCompareItem } from "@ampm/core";
import { DEEP_PEACOCK, drawSurfaces } from "@ampm/ui/testing";

import { createTestQueryClient, pendingFetch, TEST_API_BASE } from "../../test/api";
import { renderWithProviders, screen } from "../../test/render";
import { ComparePhone } from "./compare-phone";
import { HAVELI, PAVILION } from "./hotels-screen.fixtures";

const ITEMS: HotelCompareItem[] = [PAVILION, HAVELI].map((hotel) => ({
  ...hotel,
  rates: { status: "on_request", asOf: null, items: [] },
}));
const queryClient = createTestQueryClient();

/** The side by side with one line, on which this hotel is the best. */
const sideBySide = (bestId: string) => (
  <ApiProvider baseUrl={TEST_API_BASE} fetch={pendingFetch} queryClient={queryClient}>
    <ComparePhone
      items={ITEMS}
      covers={new Map()}
      enquiries={new Map()}
      canAsk={false}
      lines={[
        {
          key: "holds",
          label: "Holds",
          cells: ITEMS.map(({ id }) => ({
            hotelId: id,
            text: "420",
            spoken: "420",
            isBest: id === bestId,
          })),
        },
      ]}
    />
  </ApiProvider>
);

describe("ComparePhone as a phone draws it", () => {
  afterEach(() => jest.restoreAllMocks());

  it("keeps a hotel's cell when it becomes the best on its line, and when another does", async () => {
    drawSurfaces();
    const cell = () => screen.getByLabelText(new RegExp(`^${HAVELI.name}, Holds: 420`));
    const view = await renderWithProviders(sideBySide(PAVILION.id));
    const drawn = cell();
    expect(drawn).not.toHaveStyle({ backgroundColor: DEEP_PEACOCK });

    await view.rerender(sideBySide(HAVELI.id));
    expect(cell()).toHaveStyle({ backgroundColor: DEEP_PEACOCK });
    expect(cell() === drawn).toBe(true);
    await view.rerender(sideBySide(PAVILION.id));
    expect(cell()).not.toHaveStyle({ backgroundColor: DEEP_PEACOCK });
    expect(cell() === drawn).toBe(true);
  });
});
