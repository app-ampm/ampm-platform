import { Text } from "react-native";

import type { MeResponse } from "@ampm/core";

import { renderWithApi } from "../../test/api";
import { fireEvent, screen } from "../../test/render";
import { ME_DEMO, ME_SUBSCRIBER, jsonResponse } from "../portal/portal.fixtures";
import { DemoAccountFrame } from "./demo-account-frame";

let mockPathname = "/portal";
jest.mock("expo-router", () => ({
  usePathname: () => mockPathname,
  useRouter: () => ({ push: jest.fn(), replace: jest.fn(), back: jest.fn() }),
}));
jest.mock("@/lib/session", () => ({ useIsSignedIn: () => true }));

function meFetch(me: MeResponse): typeof fetch {
  return async () => jsonResponse({ data: me });
}

async function renderFrame(me: MeResponse): Promise<void> {
  await renderWithApi(
    <DemoAccountFrame>
      <Text>Screen</Text>
    </DemoAccountFrame>,
    meFetch(me),
  );
}

describe("DemoAccountFrame (DM-01's strip)", () => {
  beforeEach(() => {
    mockPathname = "/portal";
  });

  it("shows a demo prospect the strip on the portal, with Talk to AMPM", async () => {
    await renderFrame(ME_DEMO);
    expect(await screen.findByTestId("demo-account-strip")).toBeOnTheScreen();
    await fireEvent.press(screen.getByTestId("demo-account-talk"));
    expect(await screen.findByTestId("demo-contact-sheet")).toBeOnTheScreen();
  });

  it("shows nothing to a client, and nothing off the portal", async () => {
    await renderFrame(ME_SUBSCRIBER);
    expect(await screen.findByText("Screen")).toBeOnTheScreen();
    expect(screen.queryByTestId("demo-account-strip")).toBeNull();
  });

  it("shows nothing on the sign-in screen", async () => {
    mockPathname = "/sign-in";
    await renderFrame(ME_DEMO);
    expect(await screen.findByText("Screen")).toBeOnTheScreen();
    expect(screen.queryByTestId("demo-account-strip")).toBeNull();
  });
});
