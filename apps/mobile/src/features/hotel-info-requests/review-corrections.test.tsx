import { jsonResponse } from "../../test/api";
import { fireEvent, screen, waitFor } from "../../test/render";
import {
  ok,
  renderWithApi,
  REQUEST_ID,
  routedFetch,
  type FetchFn,
} from "./info-requests.test-utils";
import { ReviewCorrections } from "./review-corrections";

/* Marking a hotel's correction done on TW-100 (D-272), and putting a wrong tap back. */

const CORRECTION = {
  id: "018f0000-0000-7000-8000-0000000d4001",
  message: "The lawn seats 400, not 300.",
  createdAt: "2026-12-20T10:00:00.000Z",
  handledAt: null,
};
const PATH = `/hotels-admin/info-requests/${REQUEST_ID}/corrections/${CORRECTION.id}`;
const MARK = `review-correction-mark-${CORRECTION.id}`;

async function renderCorrections(fetch: FetchFn, handledAt: string | null = null): Promise<void> {
  const corrections = [{ ...CORRECTION, handledAt }];
  await renderWithApi(
    <ReviewCorrections requestId={REQUEST_ID} corrections={corrections} />,
    fetch,
  );
}

describe("ReviewCorrections", () => {
  it("marks one done", async () => {
    const sent: unknown[] = [];
    await renderCorrections(
      routedFetch({
        [PATH]: (init) => {
          sent.push([init?.method, JSON.parse(String(init?.body))]);
          return ok({ ...CORRECTION, handledAt: "2026-12-21T10:00:00.000Z" });
        },
      }),
    );
    expect(screen.getByText("To do")).toBeOnTheScreen();
    expect(screen.getByTestId(MARK)).toHaveTextContent("Mark as done");
    await fireEvent.press(screen.getByTestId(MARK));
    await waitFor(() => expect(sent).toEqual([["PATCH", { isHandled: true }]]));
  });

  it("puts one back to do", async () => {
    const sent: unknown[] = [];
    await renderCorrections(
      routedFetch({
        [PATH]: (init) => {
          sent.push(JSON.parse(String(init?.body)));
          return ok(CORRECTION);
        },
      }),
      "2026-12-21T10:00:00.000Z",
    );
    expect(screen.getByText("Done")).toBeOnTheScreen();
    expect(screen.getByTestId(MARK)).toHaveTextContent("Not done yet");
    await fireEvent.press(screen.getByTestId(MARK));
    await waitFor(() => expect(sent).toEqual([{ isHandled: false }]));
  });

  it("gives AMPM's own reason when it could not be saved, and leaves it to do", async () => {
    const error = { code: "not_found", message: "No such correction on this request" };
    await renderCorrections(routedFetch({ [PATH]: () => jsonResponse({ error }, 404) }));
    await fireEvent.press(screen.getByTestId(MARK));
    expect(await screen.findByText(error.message)).toBeOnTheScreen();
    expect(screen.getByText("To do")).toBeOnTheScreen();
  });
});
