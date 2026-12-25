import { render } from "../../test/render";
import {
  AssistanceRequestFromAddress,
  type AssistanceRequestAddress,
} from "./assistance-request-from-address";
import type { AssistanceRequestStart } from "./assistance-request-screen";

const mockOpened = jest.fn<null, [{ start: AssistanceRequestStart }]>(() => null);
jest.mock("./assistance-request-screen", () => ({
  AssistanceRequestScreen: (props: { start: AssistanceRequestStart }) => mockOpened(props),
}));

/** What the page is asked to start with. */
async function startOf(address: AssistanceRequestAddress) {
  mockOpened.mockClear();
  await render(<AssistanceRequestFromAddress address={address} />);
  return mockOpened.mock.calls[0]?.[0].start;
}

describe("a new request, as its address opens it", () => {
  it("starts with the hotels it names, each once", async () => {
    const start = await startOf({ hotelIds: "a,b,a", hotelId: "c" });
    expect(start?.target).toEqual({ kind: "hotels", hotelIds: ["a", "b", "c"] });
  });

  it("starts with help choosing in a place, or with a draft to finish", async () => {
    const choosing = await startOf({ destinationId: "d1" });
    expect(choosing?.target).toEqual({ kind: "choose", destinationId: "d1" });
    expect((await startOf({ draftId: "r1" }))?.draftId).toBe("r1");
  });
});
