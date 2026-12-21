import { renderWithProviders, screen } from "../../test/render";
import { detailFixture, STAFF_USER_ID } from "./consultancy-admin.test-utils";
import { EnquiryHeading } from "./enquiry-heading";

describe("EnquiryHeading: who holds it", () => {
  it("says nobody is on it yet while nobody holds the enquiry", async () => {
    await renderWithProviders(<EnquiryHeading enquiry={detailFixture()} />);
    const holder = screen.getByTestId("enquiry-heading-holder");
    expect(holder).toHaveTextContent("Nobody on it yet");
    expect(holder).toHaveProp("accessibilityLabel", "Unassigned");
  });

  it("names the holder, short on the page and in full for a screen reader", async () => {
    const enquiry = detailFixture({
      assignedUserId: STAFF_USER_ID,
      assignedUserName: "Meera Iyer",
    });
    await renderWithProviders(<EnquiryHeading enquiry={enquiry} />);
    const holder = screen.getByTestId("enquiry-heading-holder");
    expect(holder).toHaveTextContent("With Meera I.");
    expect(holder).toHaveProp("accessibilityLabel", "Held by Meera Iyer");
  });
});
