import { DEMO_REQUEST_ERRORS, SIGN_IN_ERRORS } from "@ampm/core";

import { fireEvent, screen, waitFor } from "../../test/render";
import { authFetch, GRANT, ok, refused, renderWithApi } from "./auth.test-utils";
import { DemoArrivalScreen } from "./demo-arrival-screen";

const mockReplace = jest.fn();
const mockRedirect = jest.fn();
jest.mock("expo-router", () => ({
  useLocalSearchParams: () => ({}),
  useRouter: () => ({ replace: mockReplace, push: jest.fn(), back: jest.fn() }),
  Redirect: ({ href }: { href: string }) => {
    mockRedirect(href);
    return null;
  },
}));
const mockSetAccessToken = jest.fn();
let mockIsSignedIn = false;
jest.mock("@/lib/session", () => ({
  setAccessToken: (token: string | null, persistence?: string) =>
    mockSetAccessToken(token, persistence),
  useIsSignedIn: () => mockIsSignedIn,
}));

const ENTRY = "one-time-entry-from-the-website";
const PATH = "/auth/demo/enter";
const open = (api: ReturnType<typeof authFetch>, entry: string | undefined = ENTRY) =>
  renderWithApi(<DemoArrivalScreen entry={entry} />, api.fetch);

beforeEach(() => {
  jest.clearAllMocks();
  mockIsSignedIn = false;
});

describe("DemoArrivalScreen (D-442)", () => {
  it("takes them in with nothing to press, giving the entry in once", async () => {
    const api = authFetch({ [PATH]: () => ok(GRANT) });
    await open(api);
    await waitFor(() => expect(mockReplace).toHaveBeenCalledWith("/"));
    expect(api.calls).toEqual([{ path: PATH, body: { entry: ENTRY } }]);
    expect(mockSetAccessToken).toHaveBeenCalledWith("client-token", "session");
  });

  it("leads to sign-in when the entry was used already", async () => {
    const spent = () => refused("unauthenticated", SIGN_IN_ERRORS.demoEntrySpent, 401);
    await open(authFetch({ [PATH]: spent }));
    expect(
      await screen.findByRole("header", { name: "Welcome back to your demo" }),
    ).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole("button", { name: "Sign in" }));
    expect(mockReplace).toHaveBeenCalledWith("/sign-in");
    expect(mockSetAccessToken).not.toHaveBeenCalled();
  });

  it("keeps the entry for another try when nothing answered", async () => {
    let tries = 0;
    const api = authFetch({
      [PATH]: () =>
        tries++ === 0 ? refused("unavailable", DEMO_REQUEST_ERRORS.unavailable, 503) : ok(GRANT),
    });
    await open(api);
    await fireEvent.press(await screen.findByRole("button", { name: "Try again" }));
    await waitFor(() => expect(mockReplace).toHaveBeenCalledWith("/"));
    expect(api.calls).toHaveLength(2);
  });

  it("asks whoever is signed in before their session gives way to the demo's", async () => {
    mockIsSignedIn = true;
    const api = authFetch({ [PATH]: () => ok(GRANT) });
    await open(api);
    expect(screen.getByRole("header", { name: "Open the demo here?" })).toBeOnTheScreen();
    expect(api.calls).toEqual([]);
    await fireEvent.press(screen.getByRole("button", { name: "Stay signed in" }));
    expect(mockReplace).toHaveBeenCalledWith("/");
    expect(mockSetAccessToken).not.toHaveBeenCalled();
    await fireEvent.press(screen.getByRole("button", { name: "Open the demo" }));
    await waitFor(() => expect(mockSetAccessToken).toHaveBeenCalledWith("client-token", "session"));
    expect(api.calls).toHaveLength(1);
  });

  it("without an entry leads to sign-in, or straight on for whoever is still signed in", async () => {
    const api = authFetch({});
    await open(api, "");
    expect(screen.getByRole("button", { name: "Sign in" })).toBeOnTheScreen();
    mockIsSignedIn = true;
    await open(api, "");
    expect(mockRedirect).toHaveBeenCalledWith("/");
    expect(api.calls).toEqual([]);
  });
});
