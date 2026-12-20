import { Button } from "@ampm/ui";

import { PUSH_PHONE } from "@/lib/push/push-phone";
import { getAccessToken, setAccessToken } from "@/lib/session";

import { offlineFetch, renderWithApi } from "../test/api";
import { fireEvent, screen } from "../test/render";
import { useSignOut } from "./sign-out";

const mockReplace = jest.fn();
jest.mock("expo-router", () => ({ useRouter: () => ({ replace: mockReplace }) }));

function SignOut() {
  return <Button onPress={useSignOut()}>Sign out</Button>;
}

describe("useSignOut", () => {
  it("stops pushes on the phone and leaves, with no connection", async () => {
    const forget = jest.spyOn(PUSH_PHONE, "forget");
    setAccessToken("signed-in-token");
    await renderWithApi(<SignOut />, offlineFetch);
    await fireEvent.press(screen.getByText("Sign out"));
    expect(forget).toHaveBeenCalledTimes(1);
    expect(getAccessToken()).toBeNull();
    expect(mockReplace).toHaveBeenCalledWith("/sign-in");
  });
});
