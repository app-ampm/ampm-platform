import { failure } from "../../test/api";
import { fireEvent, screen, waitFor, within } from "../../test/render";
import { keys, showDeveloper, whatsappInUse } from "./developer.test-utils";

/* The Keys tab of the Developer page (D-436). Every key here is made up. */

jest.mock("expo-router", () => ({
  useRouter: () => ({ dismissTo: jest.fn(), setParams: jest.fn() }),
  useLocalSearchParams: () => ({ tab: "keys" }),
}));

const KEYS = "/admin/developer/keys";
const press = async (testID: string) => fireEvent.press(await screen.findByTestId(testID));
const type = async (testID: string, text: string) =>
  fireEvent.changeText(await screen.findByTestId(testID), text);

describe("the keys of the providers", () => {
  it("shows which are there and how each ends, never a key", async () => {
    await showDeveloper();
    const payments = await screen.findByTestId("developer-keys-payments");
    expect(within(payments).getByText("In use")).toBeOnTheScreen();
    expect(within(payments).getByText("…4f2a")).toBeOnTheScreen();
    expect(within(payments).getByText(/^Pasted by Asha Rao/)).toBeOnTheScreen();
    const whatsapp = screen.getByTestId("developer-keys-whatsapp");
    expect(within(whatsapp).getByText("Not set")).toBeOnTheScreen();
    expect(screen.queryByTestId("developer-keys-whatsapp-remove")).toBeNull();
  });

  it("says what is missing before anything is sent, then sends it with the code", async () => {
    const sent = await showDeveloper();
    await press("developer-keys-whatsapp-change");
    await press("developer-keys-save");
    expect(await screen.findAllByText("This is needed")).toHaveLength(2);
    expect(screen.getByText("Six digits")).toBeOnTheScreen();
    expect(sent).toEqual([]);
    expect(screen.getByTestId("developer-key-accessToken").props.secureTextEntry).toBe(true);
    await type("developer-key-accessToken", " synthetic-token ");
    await type("developer-key-phoneNumberId", "100000000000001");
    await type("authenticator-code", "123456");
    await press("developer-keys-save");
    const values = { accessToken: "synthetic-token", phoneNumberId: "100000000000001" };
    await waitFor(() =>
      expect(sent).toEqual([{ path: KEYS, body: { set: "whatsapp", values, code: "123456" } }]),
    );
    expect(await screen.findByText("WhatsApp: the new keys work and are in use")).toBeOnTheScreen();
  });

  it("sends only what was changed: a key left empty stays", async () => {
    const sent = await showDeveloper({ keys: keys({ asksForCode: false }) });
    await press("developer-keys-payments-change");
    expect(await screen.findByPlaceholderText("Leave empty to keep …4f2a")).toBeOnTheScreen();
    expect(screen.queryByTestId("authenticator-code")).toBeNull();
    await type("developer-key-keyId", "rzp_live_synthetic");
    await press("developer-keys-save");
    const body = { set: "payments", values: { keyId: "rzp_live_synthetic" } };
    await waitFor(() => expect(sent).toEqual([{ path: KEYS, body }]));
  });

  it("puts what the provider said under its field, and asks for a new code", async () => {
    const words = "Razorpay doesn’t know this key and secret together";
    const details = [{ path: "values.keySecret", message: words }];
    await showDeveloper({ change: failure("validation_failed", 400, words, details) });
    await press("developer-keys-payments-change");
    await type("developer-key-keySecret", "synthetic");
    await type("authenticator-code", "123456");
    await press("developer-keys-save");
    expect(await screen.findByText(words)).toBeOnTheScreen();
    expect(screen.getByTestId("authenticator-code").props.value).toBe("");
  });

  it("shows the address to give Meta once both keys for its reports are there (D-439)", async () => {
    await showDeveloper({ keys: keys({ sets: [whatsappInUse(true)] }) });
    const address = await screen.findByTestId("developer-whatsapp-address-url");
    expect(address).toHaveTextContent(/^https?:\/\/.+\/notifications\/webhooks\/whatsapp$/);
    expect(screen.getByText(/subscribe to “messages”/)).toBeOnTheScreen();
  });

  it("says what is lost while Meta can't report, and takes both keys without the others", async () => {
    const sent = await showDeveloper({
      keys: keys({ sets: [whatsappInUse(false)], asksForCode: false }),
    });
    expect(await screen.findByText(/nobody hears of those/)).toBeOnTheScreen();
    expect(screen.queryByTestId("developer-whatsapp-address-url")).toBeNull();
    await press("developer-keys-whatsapp-change");
    expect((await screen.findByTestId("developer-key-appSecret")).props.secureTextEntry).toBe(true);
    await type("developer-key-appSecret", "change-me-secret");
    await type("developer-key-verifyToken", "synthetic-word");
    await press("developer-keys-save");
    const values = { appSecret: "change-me-secret", verifyToken: "synthetic-word" };
    await waitFor(() => expect(sent).toEqual([{ path: KEYS, body: { set: "whatsapp", values } }]));
  });

  it("asks where the SMS test goes", async () => {
    const sent = await showDeveloper({ keys: keys({ asksForCode: false }) });
    await press("developer-keys-sms-change");
    await type("developer-key-apiKey", "synthetic-key");
    await type("developer-key-signInTemplate", "1000000000000000001");
    await press("developer-keys-save");
    expect(await screen.findByText(/Write it with the country code/)).toBeOnTheScreen();
    await press("developer-key-provider");
    await press("developer-key-provider-option-msg91");
    await type("developer-key-testMobile", "+91 98000 00000");
    await press("developer-keys-save");
    await waitFor(() => expect(sent).toHaveLength(1));
    expect(sent[0]?.body).toMatchObject({
      testMobile: "+919800000000",
      values: { provider: "msg91", showsCodes: "false" },
    });
  });

  it("removes pasted keys only after saying what stops, and with the code", async () => {
    const sent = await showDeveloper();
    await press("developer-keys-payments-remove");
    expect(await screen.findByText(/clients can’t pay on the portal/)).toBeOnTheScreen();
    await press("developer-keys-remove-sheet-confirm");
    expect(await screen.findByText("Six digits")).toBeOnTheScreen();
    await type("authenticator-code", "123456");
    await press("developer-keys-remove-sheet-confirm");
    const body = { set: "payments", code: "123456" };
    await waitFor(() => expect(sent).toEqual([{ path: `${KEYS}/remove`, body }]));
  });
});
