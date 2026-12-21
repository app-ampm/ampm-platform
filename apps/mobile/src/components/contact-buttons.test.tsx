import { Linking } from "react-native";

import { uiCopy } from "@ampm/ui";

import { fireEvent, renderWithProviders, screen } from "../test/render";
import { ContactButtons } from "./contact-buttons";

const openURL = jest.spyOn(Linking, "openURL");

beforeEach(() => openURL.mockReset().mockResolvedValue(undefined));
afterAll(() => openURL.mockRestore());

describe("ContactButtons", () => {
  it("calls or writes on WhatsApp to someone with a mobile, naming them", async () => {
    await renderWithProviders(
      <ContactButtons name="Rohit" phone="+919911023344" email="rohit@example.com" />,
    );
    await fireEvent.press(screen.getByRole("button", { name: "Call Rohit" }));
    expect(openURL).toHaveBeenLastCalledWith("tel:+919911023344");
    await fireEvent.press(screen.getByRole("button", { name: "Write to Rohit on WhatsApp" }));
    expect(openURL).toHaveBeenLastCalledWith("https://wa.me/919911023344");
    expect(screen.queryByRole("button", { name: "Email Rohit" })).toBeNull();
  });

  it("writes an email to someone without a mobile, and offers nothing without either", async () => {
    await renderWithProviders(
      <>
        <ContactButtons name="Asha" phone={null} email="asha@example.com" />
        <ContactButtons name="Nobody" phone={null} email={null} />
      </>,
    );
    expect(screen.getAllByRole("button")).toHaveLength(1);
    await fireEvent.press(screen.getByRole("button", { name: "Email Asha" }));
    expect(openURL).toHaveBeenLastCalledWith("mailto:asha@example.com");
  });

  it("says when the device cannot open it", async () => {
    openURL.mockRejectedValue(new Error("no dialler"));
    await renderWithProviders(<ContactButtons name="Rohit" phone="+919911023344" email={null} />);
    await fireEvent.press(screen.getByRole("button", { name: "Call Rohit" }));
    expect(await screen.findByText("This device can’t open Call")).toBeOnTheScreen();
    await fireEvent.press(screen.getByLabelText(uiCopy.dismiss));
  });
});
