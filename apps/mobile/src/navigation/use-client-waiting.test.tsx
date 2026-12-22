import { Text } from "react-native";

import type { MeResponse } from "@ampm/core";

import { ENQUIRY } from "@/features/consultancy/consultancy.fixtures";
import { ME_ENDED, ME_SUBSCRIBER } from "@/features/portal/portal.fixtures";
import { setAccessToken } from "@/lib/session";

import { ok, renderWithApi, routedFetch } from "../test/api";
import { screen, waitFor } from "../test/render";
import { useEnquiriesToAnswer } from "./use-client-waiting";

function Count() {
  return <Text testID="count">{useEnquiriesToAnswer()}</Text>;
}

/** Shows the count for this person, one proposal waiting, and says which paths were asked for. */
async function showCount(me: MeResponse): Promise<readonly string[]> {
  const asked: string[] = [];
  const answer = routedFetch({
    "/me": () => ok(me),
    "/consultancy/enquiries": () => ok({ items: [ENQUIRY], nextCursor: null }),
  });
  await renderWithApi(<Count />, (input, init) => {
    asked.push(new URL(String(input)).pathname);
    return answer(input, init);
  });
  await waitFor(() => expect(asked).toContain("/me"));
  return asked;
}

beforeEach(() => setAccessToken("signed-in-token"));

describe("the proposals counted beside Enquiries", () => {
  it("counts the one that waits for the client's answer", async () => {
    await showCount(ME_SUBSCRIBER);
    await waitFor(() => expect(screen.getByTestId("count")).toHaveTextContent("1"));
  });

  it("counts none once their plan has ended: it is theirs to read, not to answer", async () => {
    const asked = await showCount(ME_ENDED);
    await screen.findByTestId("count");
    expect(screen.getByTestId("count")).toHaveTextContent("0");
    expect(asked).not.toContain("/consultancy/enquiries");
  });
});
