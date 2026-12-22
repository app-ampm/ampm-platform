import { Text } from "react-native";

import { failure, ok, pendingFetch, renderWithApi, routedFetch } from "../test/api";
import { fireEvent, screen } from "../test/render";
import { clientMe } from "../features/hotels/hotels.test-utils";
import { FormGate, type FormGateProps } from "./form-gate";

const mockReplace = jest.fn();
jest.mock("expo-router", () => ({
  useRouter: () => ({ back: jest.fn(), canGoBack: () => true, replace: mockReplace }),
}));

const FORM = "The form";
const CLOSED = { title: "Ask hotels once you have a plan" };

const show = (fetchImpl: typeof fetch, closed?: FormGateProps["closed"]) =>
  renderWithApi(
    <FormGate
      title="Ask AMPM"
      signInTitle="Sign in to write to AMPM"
      home="/portal/chat"
      closed={closed}
    >
      <Text>{FORM}</Text>
    </FormGate>,
    fetchImpl,
  );

describe("FormGate", () => {
  it("asks a signed-out person to sign in before they type anything", async () => {
    await show(() => Promise.resolve(failure("unauthenticated", 401)));
    expect(await screen.findByText("Sign in to write to AMPM")).toBeOnTheScreen();
    expect(screen.getByRole("header", { name: "Ask AMPM" })).toBeOnTheScreen();
    expect(screen.queryByText(FORM)).toBeNull();
    await fireEvent.press(screen.getByRole("button", { name: "Sign in" }));
    expect(mockReplace).toHaveBeenCalledWith("/sign-in");
  });

  it("says what opens the form to an account that may not send it", async () => {
    await show(routedFetch({ "/me": () => ok(clientMe([])) }), CLOSED);
    expect(screen.getByText(CLOSED.title)).toBeOnTheScreen();
    expect(screen.queryByText(FORM)).toBeNull();
  });

  it("shows the form while the account loads", async () => {
    await show(pendingFetch);
    expect(screen.getByText(FORM)).toBeOnTheScreen();
  });

  it("leaves the form where it is when the account cannot be read for another reason", async () => {
    let answered = false;
    await show(() => {
      answered = true;
      return Promise.resolve(failure("internal", 500));
    });
    expect(answered).toBe(true);
    expect(await screen.findByText(FORM)).toBeOnTheScreen();
  });
});
