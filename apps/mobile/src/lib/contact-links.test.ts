import { mailUrl, telUrl, whatsappUrl } from "./contact-links";

describe("contact links", () => {
  it("dials the number as it is kept, without its spaces", () => {
    expect(telUrl("+91 98100 24680")).toBe("tel:+919810024680");
    expect(telUrl("080 2345 6789")).toBe("tel:08023456789");
    expect(telUrl("not given")).toBeNull();
    expect(telUrl(null)).toBeNull();
  });

  it("opens WhatsApp only for a number in international form", () => {
    expect(whatsappUrl("+91 98100 24680")).toBe("https://wa.me/919810024680");
    expect(whatsappUrl("98100 24680")).toBeNull();
    expect(whatsappUrl(null)).toBeNull();
  });

  it("writes to an email", () => {
    expect(mailUrl("rohit@example.com")).toBe("mailto:rohit@example.com");
    expect(mailUrl(null)).toBeNull();
  });
});
