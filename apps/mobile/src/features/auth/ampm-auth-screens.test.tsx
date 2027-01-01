import { ACTIVATION_ERRORS, SIGN_IN_ERRORS } from "@ampm/core";
import { Linking } from "react-native";

import { fireEvent, renderWithProviders, screen } from "../../test/render";
import { AmpmActivateScreen } from "./ampm-activate-screen";
import { AmpmSignInScreen } from "./ampm-sign-in-screen";
import { ForgotPasswordScreen } from "./forgot-password-screen";
import { ResetPasswordScreen } from "./reset-password-screen";
import type { StaffSignIn } from "./staff-sign-in.types";
import type { AmpmActivation } from "./use-ampm-activation";
import type { AmpmClientSignIn } from "./use-ampm-client-sign-in";

const mockReplace = jest.fn();
const mockPush = jest.fn();
jest.mock("expo-router", () => ({
  useLocalSearchParams: () => ({}),
  useRouter: () => ({ replace: mockReplace, push: mockPush, back: jest.fn() }),
}));
jest.mock("react-native-qrcode-svg", () => () => null);

const mockSession: { current: StaffSignIn | null } = { current: null };
jest.mock("./use-ampm-sign-in", () => ({ useAmpmSignIn: () => mockSession.current }));

// The client card's own flow runs against a fake API in ampm-client-sign-in.test.tsx; here it is a
// model, so these tests are about the screen around it.
const mockClient: { current: AmpmClientSignIn | null } = { current: null };
jest.mock("./use-ampm-client-sign-in", () => ({ useAmpmClientSignIn: () => mockClient.current }));

const mockActivation: { current: AmpmActivation | null } = { current: null };
jest.mock("./use-ampm-activation", () => ({ useAmpmActivation: () => mockActivation.current }));

const mockApi = {
  preview: {
    isPending: false,
    isError: false,
    error: null as Error | null,
    data: undefined as unknown,
  },
  forgot: { mutate: jest.fn(), isSuccess: false, isPending: false, isError: false, error: null },
  reset: {
    mutate: jest.fn(),
    isSuccess: false,
    isPending: false,
    isError: false,
    error: null as Error | null,
  },
};
jest.mock("@ampm/api-client", () => ({
  isUnanswered: () => false,
  useInvitationPreview: () => mockApi.preview,
  useForgotPassword: () => mockApi.forgot,
  useResetPassword: () => mockApi.reset,
}));

function session(overrides: Partial<StaffSignIn>): StaffSignIn {
  return {
    phase: { kind: "credentials" },
    pending: false,
    error: undefined,
    email: "",
    setEmail: jest.fn(),
    signIn: jest.fn(),
    submitChallenge: jest.fn(),
    toggleRecoveryCode: jest.fn(),
    submitRecoveryCode: jest.fn(),
    ...overrides,
  };
}

/** The mobile form with this typed in it. */
function addressOf(number: string): AmpmClientSignIn["address"] {
  return {
    kind: "phone",
    phone: { country: "IN", number },
    setPhone: jest.fn(),
    email: "",
    setEmail: jest.fn(),
    switchKind: jest.fn(),
    hasText: number !== "",
    invalid: undefined,
    invalidWords: "",
    read: jest.fn(),
  };
}

const CODE_ON_ITS_WAY: Partial<AmpmClientSignIn> = {
  sent: { expiresInSeconds: 300, resendAfterSeconds: 30, by: ["email"] },
  sentTo: "+91 98765 43210",
};

function clientSignIn(overrides: Partial<AmpmClientSignIn>): AmpmClientSignIn {
  return {
    address: addressOf(""),
    sentTo: "",
    rememberDevice: false,
    setRememberDevice: jest.fn(),
    sendCode: jest.fn(),
    sent: null,
    formError: undefined,
    code: "",
    setCode: jest.fn(),
    confirm: jest.fn(),
    resend: jest.fn(),
    change: jest.fn(),
    verifying: false,
    sending: false,
    codeError: undefined,
    sendError: undefined,
    ...overrides,
  };
}

beforeEach(() => {
  jest.clearAllMocks();
  mockClient.current = clientSignIn({});
  mockApi.preview = { isPending: false, isError: false, error: null, data: undefined };
  mockApi.reset = { ...mockApi.reset, isSuccess: false, isError: false, error: null };
});

/** A className's classes, matched whole. */
const classes = (value: unknown): readonly string[] =>
  typeof value === "string" ? value.split(/\s+/) : [];

/** The screen opens on the client card; the staff screen is one tap away. */
async function openTeamSignIn() {
  await renderWithProviders(<AmpmSignInScreen />);
  await fireEvent.press(screen.getByRole("button", { name: "AMPM team sign-in" }));
}

describe("AMPM's own sign-in screen: client and team", () => {
  it("opens on the client's form, with the team's sign-in under it and the way back", async () => {
    mockSession.current = session({});
    await renderWithProviders(<AmpmSignInScreen />);
    expect(screen.getByRole("header", { name: "Welcome back" })).toBeOnTheScreen();
    expect(screen.getByLabelText("Mobile number")).toBeOnTheScreen();
    expect(screen.queryByText("Work email")).toBeNull();

    await fireEvent.press(screen.getByRole("button", { name: "AMPM team sign-in" }));
    expect(screen.getByText("Work email")).toBeOnTheScreen();
    expect(screen.queryByRole("header", { name: "Welcome back" })).toBeNull();
    expect(screen.getByRole("header", { name: "Team sign-in" })).toBeOnTheScreen();

    await fireEvent.press(screen.getByRole("button", { name: "I’m a client" }));
    expect(screen.getByRole("header", { name: "Welcome back" })).toBeOnTheScreen();
  });

  it("keeps one gold action, Send me a code; the switch is a text button that says where it goes", async () => {
    mockSession.current = session({});
    mockClient.current = clientSignIn({ address: addressOf("9876543210") });
    await renderWithProviders(<AmpmSignInScreen />);
    const gold = screen
      .getAllByRole("button")
      .filter((button) => classes(button.props.className).includes("bg-brand"));
    expect(gold.map((button) => button.props.accessibilityLabel)).toEqual(["Send me a code"]);
    expect(screen.getByRole("button", { name: "AMPM team sign-in" }).props.accessibilityHint).toBe(
      "Sign in with your work email, password and authenticator",
    );
  });

  it("leaves the switch off the client's code step, which has Change", async () => {
    mockSession.current = session({});
    mockClient.current = clientSignIn(CODE_ON_ITS_WAY);
    await renderWithProviders(<AmpmSignInScreen />);
    expect(screen.getByRole("button", { name: "Change what you sign in with" })).toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: "AMPM team sign-in" })).toBeNull();
  });

  it("leaves the way back off the staff's code step", async () => {
    mockSession.current = session({ phase: { kind: "totpCode" } });
    await openTeamSignIn();
    expect(screen.getByLabelText("Authenticator code")).toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: "I’m a client" })).toBeNull();
  });
});

describe("access help under both sign-in forms (AUTH-04, D-230)", () => {
  const help = () => screen.getByRole("link", { name: "Need access? Contact AMPM" });

  it("opens the website's access-help page from the client's form", async () => {
    const openURL = jest.spyOn(Linking, "openURL").mockResolvedValue(undefined);
    mockSession.current = session({});
    await renderWithProviders(<AmpmSignInScreen />);
    await fireEvent.press(help());
    expect(openURL).toHaveBeenCalledWith("http://localhost:3417/access-help");
    openURL.mockRestore();
  });

  it("stays on the client's code step", async () => {
    mockSession.current = session({ phase: { kind: "totpCode" } });
    mockClient.current = clientSignIn(CODE_ON_ITS_WAY);
    await renderWithProviders(<AmpmSignInScreen />);
    expect(screen.getByRole("link", { name: "No code? Contact AMPM" })).toBeOnTheScreen();
  });

  it("sits under the staff card", async () => {
    mockSession.current = session({});
    await openTeamSignIn();
    expect(help()).toBeOnTheScreen();
  });
});

describe("AMPM's own staff sign-in screen", () => {
  it("offers a forgotten-password link on the first step", async () => {
    mockSession.current = session({});
    await openTeamSignIn();
    await fireEvent.press(screen.getByText("Forgot your password?"));
    expect(mockPush).toHaveBeenCalledWith("/forgot-password");
  });

  it("offers a spare code in place of the authenticator code", async () => {
    const toggleRecoveryCode = jest.fn();
    mockSession.current = session({ phase: { kind: "totpCode" }, toggleRecoveryCode });
    await openTeamSignIn();
    await fireEvent.press(screen.getByText("I don’t have my phone"));
    expect(toggleRecoveryCode).toHaveBeenCalled();
  });
});

describe("AMPM's own activation screen", () => {
  const activation = (phase: AmpmActivation["phase"]): AmpmActivation => ({
    phase,
    pending: false,
    error: undefined,
    setPassword: jest.fn(),
    confirmCode: jest.fn(),
    finish: jest.fn(),
  });

  it("greets a staff invitation and asks for a password", async () => {
    mockApi.preview = {
      ...mockApi.preview,
      data: { name: "Sana", email: "sana@ampm.example", userType: "staff" },
    };
    mockActivation.current = activation({ kind: "password" });
    await renderWithProviders(<AmpmActivateScreen inviteToken="invite" />);
    expect(screen.getByRole("header", { name: "Choose a password" })).toBeOnTheScreen();
    expect(screen.getByText(/Welcome, Sana. This one is for sana@ampm.example/)).toBeOnTheScreen();
    expect(screen.getByLabelText("Password, current step")).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Continue" })).toBeDisabled();
  });

  it("sends an already-active account to sign-in", async () => {
    mockApi.preview = {
      ...mockApi.preview,
      isError: true,
      error: new Error(ACTIVATION_ERRORS.alreadyActive),
    };
    mockActivation.current = activation({ kind: "password" });
    await renderWithProviders(<AmpmActivateScreen inviteToken="invite" />);
    await fireEvent.press(screen.getByText("Go to sign-in"));
    expect(mockReplace).toHaveBeenCalledWith("/sign-in");
  });

  it("shows the spare codes once and enters the app only when they are saved", async () => {
    mockApi.preview = {
      ...mockApi.preview,
      data: { name: "Sana", email: "sana@ampm.example", userType: "staff" },
    };
    const codes = Array.from({ length: 10 }, (_, i) => `ABCD${i}-EFGHJ`);
    const ready = activation({ kind: "recoveryCodes", codes });
    mockActivation.current = ready;
    await renderWithProviders(<AmpmActivateScreen inviteToken="invite" />);
    for (const code of codes) expect(screen.getByText(code)).toBeTruthy();
    await fireEvent.press(screen.getByText("I’ve saved them"));
    expect(ready.finish).toHaveBeenCalled();
  });

  it("explains an incomplete link", async () => {
    mockActivation.current = activation({ kind: "password" });
    await renderWithProviders(<AmpmActivateScreen inviteToken={undefined} />);
    expect(screen.getByText(/This page opens from the link in your invitation/)).toBeTruthy();
    // Nobody is left without a way on.
    expect(screen.getByRole("button", { name: "Go to sign-in" })).toBeOnTheScreen();
  });
});

describe("password recovery screens", () => {
  it("asks for the work email and sends the reset request", async () => {
    await renderWithProviders(<ForgotPasswordScreen />);
    await fireEvent.changeText(screen.getByLabelText("Work email"), " sana@ampm.example ");
    await fireEvent.press(screen.getByText("Send me a link"));
    expect(mockApi.forgot.mutate).toHaveBeenCalledWith({ email: "sana@ampm.example" });
  });

  it("saves a new password only once it is long enough and typed twice", async () => {
    mockApi.reset = { ...mockApi.reset, isError: false, isSuccess: false };
    await renderWithProviders(<ResetPasswordScreen token="reset" />);
    const save = () => screen.getByRole("button", { name: "Save my password" });
    await fireEvent.changeText(screen.getByLabelText("New password"), "lantern river");
    expect(screen.getByText("13 letters or numbers")).toBeOnTheScreen();
    expect(save()).toBeDisabled();
    await fireEvent.changeText(screen.getByLabelText("Type it again"), "lantern river");
    expect(screen.getByText("Both are the same")).toBeOnTheScreen();
    await fireEvent.press(save());
    expect(mockApi.reset.mutate).toHaveBeenCalledWith({
      token: "reset",
      password: "lantern river",
    });
  });

  it("keeps a password anyone would guess from being saved, and says so (D-277)", async () => {
    mockApi.reset = { ...mockApi.reset, isError: false, isSuccess: false };
    await renderWithProviders(<ResetPasswordScreen token="reset" />);
    await fireEvent.changeText(screen.getByLabelText("New password"), "password12345");
    await fireEvent.changeText(screen.getByLabelText("Type it again"), "password12345");
    expect(screen.getByText("Too easy to guess. Try three random words")).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Save my password" })).toBeDisabled();
  });

  it("offers a new link when the reset link has expired", async () => {
    mockApi.reset = {
      ...mockApi.reset,
      isError: true,
      error: new Error(SIGN_IN_ERRORS.invalidResetLink),
    };
    await renderWithProviders(<ResetPasswordScreen token="reset" />);
    await fireEvent.press(screen.getByText("Send me a new link"));
    expect(mockReplace).toHaveBeenCalledWith("/forgot-password");
  });

  it("confirms a changed password and points to sign-in", async () => {
    mockApi.reset = { ...mockApi.reset, isSuccess: true };
    await renderWithProviders(<ResetPasswordScreen token="reset" />);
    expect(screen.getByText(/Your password is changed/)).toBeTruthy();
  });
});
