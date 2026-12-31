import { SIGN_IN_ERRORS } from "@ampm/core";

import { act, fireEvent, screen, waitFor } from "../../test/render";
import { AmpmSignInScreen } from "./ampm-sign-in-screen";
import {
  authFetch,
  createTestQueryClient,
  GRANT,
  neverAnswers,
  ok,
  refused,
  renderWithApi,
} from "./auth.test-utils";

const mockReplace = jest.fn();
jest.mock("expo-router", () => ({
  useLocalSearchParams: () => ({}),
  useRouter: () => ({ replace: mockReplace, push: jest.fn(), back: jest.fn() }),
}));
const mockSetAccessToken = jest.fn();
jest.mock("@/lib/session", () => ({
  setAccessToken: (token: string | null, persistence?: string) =>
    mockSetAccessToken(token, persistence),
}));

const MOBILE = "98765 43210";
/** The grey example in the empty box. */
const HINT = `e.g. ${MOBILE}`;
const PHONE = "+919876543210";
/** A code nothing could carry: the API returns it for the screen. */
const SHOWN = { expiresInSeconds: 300, resendAfterSeconds: 30, by: [], screenCode: "482917" };
/** A code on its way to the mobile and the email. */
const SENT = { expiresInSeconds: 300, resendAfterSeconds: 30, by: ["whatsapp", "email"] };

/** The real screen, hooks and API client, against the fake API; the cache's clear is watched. */
async function renderScreen(api: ReturnType<typeof authFetch>) {
  const queryClient = createTestQueryClient();
  const clear = jest.spyOn(queryClient, "clear");
  await renderWithApi(<AmpmSignInScreen />, api.fetch, { queryClient });
  return { clear };
}

async function sendCode(mobile = MOBILE) {
  await fireEvent.changeText(screen.getByPlaceholderText(HINT), mobile);
  await fireEvent.press(screen.getByRole("button", { name: "Send me a code" }));
}

beforeEach(() => jest.clearAllMocks());

describe("AMPM's own client sign-in (D-147)", () => {
  it("asks for a code for the mobile, shows one that could not be sent, and signs in with it", async () => {
    const api = authFetch({
      "/auth/client/code": () => ok(SHOWN),
      "/auth/client/sign-in": () => ok(GRANT),
    });
    const { clear } = await renderScreen(api);
    await sendCode();

    expect(await screen.findByText(`+91 ${MOBILE}`)).toBeOnTheScreen();
    expect(api.calls).toEqual([{ path: "/auth/client/code", body: { phone: PHONE } }]);
    expect(screen.getByText("482917")).toBeOnTheScreen();
    expect(screen.getByText("Shown here because we couldn’t send it to you.")).toBeOnTheScreen();
    expect(screen.getByText("Enter the code below.")).toBeOnTheScreen();

    await fireEvent.press(screen.getByRole("button", { name: "Use this code" }));
    await waitFor(() => expect(mockReplace).toHaveBeenCalledWith("/"));
    expect(api.calls.slice(1)).toEqual([
      {
        path: "/auth/client/sign-in",
        body: { phone: PHONE, code: "482917", rememberDevice: false },
      },
    ]);
    // Not remembered: kept only until the app or browser closes (D-231).
    expect(mockSetAccessToken).toHaveBeenCalledWith("client-token", "session");
    expect(clear).toHaveBeenCalled();
  });

  it("says how the code travels and takes the code typed in", async () => {
    const api = authFetch({
      "/auth/client/code": () => ok(SENT),
      "/auth/client/sign-in": () => ok(GRANT),
    });
    await renderScreen(api);
    await sendCode();

    expect(await screen.findByText(`+91 ${MOBILE}`)).toBeOnTheScreen();
    expect(
      screen.getByText(
        "Enter the code we sent on WhatsApp and by email, to the details AMPM has for you.",
      ),
    ).toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: "Use this code" })).toBeNull();
    expect(screen.getByText("It lasts 5 minutes.")).toBeOnTheScreen();

    await fireEvent.changeText(screen.getByLabelText("Verification code"), "135790");
    await waitFor(() => expect(mockSetAccessToken).toHaveBeenCalledWith("client-token", "session"));
    expect(api.calls[1]).toEqual({
      path: "/auth/client/sign-in",
      body: { phone: PHONE, code: "135790", rememberDevice: false },
    });
  });

  it("asks for the 30-day session and keeps it on the device when Remember this device is on (D-231)", async () => {
    const api = authFetch({
      "/auth/client/code": () => ok(SHOWN),
      "/auth/client/sign-in": () => ok(GRANT),
    });
    await renderScreen(api);
    const remember = screen.getByRole("switch", { name: /Remember this device/ });
    expect(remember.props.accessibilityState).toMatchObject({ checked: false });
    await fireEvent.press(remember);
    await sendCode();
    await fireEvent.press(await screen.findByRole("button", { name: "Use this code" }));
    await waitFor(() => expect(mockSetAccessToken).toHaveBeenCalledWith("client-token", "device"));
    expect(api.calls[1]).toEqual({
      path: "/auth/client/sign-in",
      body: { phone: PHONE, code: "482917", rememberDevice: true },
    });
  });

  it("says on the form when a code was asked for too soon", async () => {
    const api = authFetch({
      "/auth/client/code": () => refused("rate_limited", SIGN_IN_ERRORS.clientCodeTooSoon, 429),
    });
    await renderScreen(api);
    await sendCode();
    expect(await screen.findByText(SIGN_IN_ERRORS.clientCodeTooSoon)).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Send me a code" })).toBeOnTheScreen();
  });

  it("says under Resend when another code is refused, keeping the step", async () => {
    let asked = 0;
    const api = authFetch({
      "/auth/client/code": () =>
        asked++ === 0
          ? ok({ ...SENT, resendAfterSeconds: 0 })
          : refused("rate_limited", SIGN_IN_ERRORS.clientCodeLimit, 429),
    });
    await renderScreen(api);
    await sendCode();
    await fireEvent.press(await screen.findByRole("button", { name: "Send a new code" }));
    expect(await screen.findByText(SIGN_IN_ERRORS.clientCodeLimit)).toBeOnTheScreen();
    expect(screen.getByLabelText("Verification code")).toBeOnTheScreen();
  });

  it("shows a wrong code under the boxes and starts no session", async () => {
    const api = authFetch({
      "/auth/client/code": () => ok(SENT),
      "/auth/client/sign-in": () =>
        refused("unauthenticated", SIGN_IN_ERRORS.invalidClientCode, 401),
    });
    await renderScreen(api);
    await sendCode();
    await fireEvent.changeText(await screen.findByLabelText("Verification code"), "111111");
    expect(await screen.findByText(SIGN_IN_ERRORS.invalidClientCode)).toBeOnTheScreen();
    expect(mockSetAccessToken).not.toHaveBeenCalled();
    expect(mockReplace).not.toHaveBeenCalled();
  });

  it("marks Send me a code busy while the code is on its way", async () => {
    await renderScreen(authFetch({ "/auth/client/code": neverAnswers }));
    await sendCode();
    await waitFor(() => expect(screen.getByRole("button", { name: "Send me a code" })).toBeBusy());
  });

  it("marks Verify busy while the code is checked, holding Change and resend meanwhile", async () => {
    const api = authFetch({
      "/auth/client/code": () => ok({ ...SENT, resendAfterSeconds: 0 }),
      "/auth/client/sign-in": neverAnswers,
    });
    await renderScreen(api);
    await sendCode();
    await fireEvent.changeText(await screen.findByLabelText("Verification code"), "135790");
    await waitFor(() => expect(screen.getByRole("button", { name: "Verify" })).toBeBusy());
    expect(screen.getByRole("button", { name: "Change what you sign in with" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Send a new code" })).toBeDisabled();
  });

  it("asks for a 10-digit mobile before sending anything", async () => {
    const api = authFetch({});
    await renderScreen(api);
    await sendCode("12345");
    expect(screen.getByText("Enter a 10-digit mobile number")).toBeOnTheScreen();
    expect(api.calls).toEqual([]);
  });

  it("signs in with a mobile from another country (D-442)", async () => {
    const api = authFetch({ "/auth/client/code": () => ok(SENT) });
    await renderScreen(api);
    await fireEvent.press(
      screen.getByRole("button", { name: "Country of the number: India (+91)" }),
    );
    await fireEvent.press(await screen.findByTestId("sign-in-mobile-country-option-GB"));
    await sendCode("1234");
    expect(screen.getByText("Enter your whole mobile number")).toBeOnTheScreen();
    await sendCode("07911 123456");
    expect(await screen.findByText("+44 7911123456")).toBeOnTheScreen();
    expect(api.calls).toEqual([{ path: "/auth/client/code", body: { phone: "+447911123456" } }]);
  });

  it("signs in with the email instead, and keeps the mobile typed before (D-442)", async () => {
    const api = authFetch({
      "/auth/client/code": () => ok({ ...SENT, by: ["email"] }),
      "/auth/client/sign-in": () => ok(GRANT),
    });
    await renderScreen(api);
    await fireEvent.changeText(screen.getByPlaceholderText(HINT), MOBILE);
    await fireEvent.press(screen.getByRole("button", { name: "Use my email instead" }));
    expect(
      screen.getByText("Type the email AMPM has for you. We’ll send you a code."),
    ).toBeOnTheScreen();
    const send = () => fireEvent.press(screen.getByRole("button", { name: "Send me a code" }));

    await fireEvent.changeText(screen.getByLabelText("Email"), "cara@");
    await send();
    expect(screen.getByText("Enter your email, like name@example.com")).toBeOnTheScreen();
    expect(api.calls).toEqual([]);

    await fireEvent.changeText(screen.getByLabelText("Email"), "cara@example.com");
    await send();
    expect(
      await screen.findByText("Enter the code we sent to the email AMPM has for you."),
    ).toBeOnTheScreen();
    expect(screen.getByText("cara@example.com")).toBeOnTheScreen();
    await fireEvent.changeText(screen.getByLabelText("Verification code"), "135790");
    await waitFor(() => expect(mockReplace).toHaveBeenCalledWith("/"));
    expect(api.calls.map(({ body }) => body)).toEqual([
      { email: "cara@example.com" },
      { email: "cara@example.com", code: "135790", rememberDevice: false },
    ]);
  });

  it("goes over to the other one and back, keeping both", async () => {
    await renderScreen(authFetch({}));
    await fireEvent.changeText(screen.getByPlaceholderText(HINT), MOBILE);
    await fireEvent.press(screen.getByRole("button", { name: "Use my email instead" }));
    await fireEvent.changeText(screen.getByLabelText("Email"), "cara@example.com");
    await fireEvent.press(screen.getByRole("button", { name: "Use my mobile instead" }));
    expect(screen.getByPlaceholderText(HINT).props.value).toBe(MOBILE);
    await fireEvent.press(screen.getByRole("button", { name: "Use my email instead" }));
    expect(screen.getByLabelText("Email").props.value).toBe("cara@example.com");
  });

  it("goes back with Change, keeping the number", async () => {
    const api = authFetch({ "/auth/client/code": () => ok(SHOWN) });
    await renderScreen(api);
    await sendCode();
    await fireEvent.press(
      await screen.findByRole("button", { name: "Change what you sign in with" }),
    );
    expect(screen.queryByText("482917")).toBeNull();
    expect(screen.getByPlaceholderText(HINT).props.value).toBe(MOBILE);
  });

  it("switches to the team's sign-in and back, keeping the typed number", async () => {
    await renderScreen(authFetch({}));
    await fireEvent.changeText(screen.getByPlaceholderText(HINT), MOBILE);
    await fireEvent.press(screen.getByRole("button", { name: "AMPM team sign-in" }));
    expect(
      screen.getByText("For the AMPM team. Clients sign in with their mobile or email."),
    ).toBeOnTheScreen();
    expect(screen.getByLabelText("Work email")).toBeOnTheScreen();

    await fireEvent.press(screen.getByRole("button", { name: "Client sign-in" }));
    expect(screen.getByPlaceholderText(HINT).props.value).toBe(MOBILE);
  });
});

describe("AMPM's own client sign-in: the wait before another code", () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  it("holds Send a new code back for the API's wait, then sends another and waits again", async () => {
    const api = authFetch({ "/auth/client/code": () => ok(SENT) });
    await renderScreen(api);
    await sendCode();

    const waiting = await screen.findByRole("button", { name: "Send a new code in 30 seconds" });
    expect(waiting).toBeDisabled();
    expect(screen.getByText("Resend 0:30")).toBeOnTheScreen();

    await act(() => jest.advanceTimersByTime(30_000));
    const ready = screen.getByRole("button", { name: "Send a new code" });
    expect(ready).toBeEnabled();
    await fireEvent.press(ready);

    expect(await screen.findByText("Resend 0:30")).toBeOnTheScreen();
    expect(api.calls.map((call) => call.path)).toEqual(["/auth/client/code", "/auth/client/code"]);
  });
});
