import { describe, expect, it } from "vitest";

import {
  httpsWebsite,
  isHotelWebAddress,
  readHttpsWebsite,
  normaliseWebAddress,
  WEB_ADDRESS_KEY_MAX_LENGTH,
  WEBSITE_MAX_LENGTH,
  webAddressHost,
} from "./web-address";

/*
 * A hotel's web address as a key (D-188 §6): the proposed-address key of a new-hotel request and the
 * duplicate hints compare these, never the text as typed.
 */
describe("normaliseWebAddress", () => {
  it("lower-cases the host and drops the scheme, www., the trailing slash, the query and the fragment", () => {
    expect(normaliseWebAddress(" HTTPS://WWW.Synthetic-Hotel.Example/Rooms/?tab=a#top ")).toBe(
      "synthetic-hotel.example/Rooms",
    );
    expect(normaliseWebAddress("https://synthetic-hotel.example/")).toBe("synthetic-hotel.example");
    expect(normaliseWebAddress("https://synthetic-hotel.example/rooms///")).toBe(
      "synthetic-hotel.example/rooms",
    );
  });

  it("reads an address typed without a scheme as the same address", () => {
    expect(normaliseWebAddress("www.synthetic-hotel.example")).toBe("synthetic-hotel.example");
    expect(normaliseWebAddress("synthetic-hotel.example:8080/Stay")).toBe(
      "synthetic-hotel.example:8080/Stay",
    );
    expect(normaliseWebAddress("//synthetic-hotel.example/x")).toBe("synthetic-hotel.example/x");
  });

  it("drops the scheme, so http and https are one hotel's address, typed either way", () => {
    expect(normaliseWebAddress("http://synthetic-hotel.example")).toBe(
      normaliseWebAddress("https://synthetic-hotel.example"),
    );
    expect(normaliseWebAddress("HTTP://www.Synthetic-Hotel.Example/Rooms/")).toBe(
      normaliseWebAddress("synthetic-hotel.example/Rooms"),
    );
  });

  it("keeps a port that is not its scheme's default", () => {
    expect(normaliseWebAddress("http://Synthetic-Hotel.Example:8080/")).toBe(
      "synthetic-hotel.example:8080",
    );
    expect(normaliseWebAddress("https://synthetic-hotel.example:443/a")).toBe(
      "synthetic-hotel.example/a",
    );
    expect(normaliseWebAddress("http://synthetic-hotel.example:80/a")).toBe(
      "synthetic-hotel.example/a",
    );
  });

  it("turns an internationalised host into punycode and keeps the path's case", () => {
    expect(normaliseWebAddress("https://www.Bücher.example/Zimmer/")).toBe(
      "xn--bcher-kva.example/Zimmer",
    );
  });

  it("drops every trailing dot of the host", () => {
    expect(normaliseWebAddress("https://synthetic-hotel.example./")).toBe(
      "synthetic-hotel.example",
    );
    expect(normaliseWebAddress("https://synthetic-hotel.example.../rooms")).toBe(
      "synthetic-hotel.example/rooms",
    );
    expect(normaliseWebAddress("www.synthetic-hotel.example..")).toBe("synthetic-hotel.example");
  });

  it("refuses a user name or password, typed with or without a scheme: no hotel's address has one", () => {
    for (const text of [
      "https://user:secret@synthetic-hotel.example/a",
      "http://user@synthetic-hotel.example",
      "user:secret@synthetic-hotel.example",
      "sales:1234@synthetic-hotel.example/rooms",
      "sales@synthetic-hotel.example",
      "//user:secret@synthetic-hotel.example",
      "synthetic-hotel.example:8080@elsewhere.example",
    ]) {
      expect(normaliseWebAddress(text), text).toBeNull();
      expect(webAddressHost(text), text).toBeNull();
    }
  });

  it("removes one leading www. only", () => {
    expect(normaliseWebAddress("https://www.www.synthetic-hotel.example")).toBe(
      "www.synthetic-hotel.example",
    );
    expect(normaliseWebAddress("https://www2.synthetic-hotel.example")).toBe(
      "www2.synthetic-hotel.example",
    );
  });

  it("percent-encodes the path as browsers do", () => {
    expect(normaliseWebAddress("https://synthetic-hotel.example/our rooms")).toBe(
      "synthetic-hotel.example/our%20rooms",
    );
  });

  it("answers null for text that is not an http or https address", () => {
    for (const text of [
      "",
      "   ",
      "not a web address",
      "ftp://synthetic-hotel.example",
      "mailto:sales@synthetic-hotel.example",
      "javascript:alert(1)",
      "https://www./",
      "https://",
    ]) {
      expect(normaliseWebAddress(text), JSON.stringify(text)).toBeNull();
    }
  });

  it("answers null when the key would be longer than its column", () => {
    const path = "é".repeat(400); // nine characters each once percent-encoded
    expect(normaliseWebAddress(`https://synthetic-hotel.example/${path}`)).toBeNull();
    const fits = `https://synthetic-hotel.example/${"a".repeat(1000)}`;
    expect(normaliseWebAddress(fits)?.length).toBeLessThanOrEqual(WEB_ADDRESS_KEY_MAX_LENGTH);
  });
});

describe("webAddressHost", () => {
  it("drops every trailing dot, as the key does", () => {
    expect(webAddressHost("https://synthetic-hotel.example../")).toBe("synthetic-hotel.example");
  });

  it("is the normalised host alone: no scheme, www., port or path", () => {
    expect(webAddressHost("https://WWW.Synthetic-Hotel.Example:8443/Rooms?a=1")).toBe(
      "synthetic-hotel.example",
    );
    expect(webAddressHost("http://synthetic-hotel.example")).toBe(
      webAddressHost("https://www.synthetic-hotel.example/"),
    );
    expect(webAddressHost("www.Bücher.example")).toBe("xn--bcher-kva.example");
  });

  it("answers null where normaliseWebAddress does", () => {
    expect(webAddressHost("ftp://synthetic-hotel.example")).toBeNull();
    expect(webAddressHost("not a web address")).toBeNull();
  });
});

/* A hotel's official website as the hotel form takes it (D-190 §2): https only. */
describe("httpsWebsite", () => {
  it("keeps an https address as the URL parser writes it in full, trimmed", () => {
    for (const [typed, kept] of [
      ["https://www.synthetic-hotel.example", "https://www.synthetic-hotel.example/"],
      [
        "https://synthetic-hotel.example/weddings?season=winter#venues",
        "https://synthetic-hotel.example/weddings?season=winter#venues",
      ],
      ["HTTPS://Synthetic-Hotel.Example/Rooms", "https://synthetic-hotel.example/Rooms"],
    ] as const) {
      expect(httpsWebsite(` ${typed} `), typed).toBe(kept);
    }
  });

  it("keeps a look-alike host in punycode, and drops what the host parser leaves out unseen", () => {
    expect(httpsWebsite("https://bücher.example")).toBe("https://xn--bcher-kva.example/");
    expect(httpsWebsite("https://synthetic-h\u0430tel.example")).toBe(
      "https://xn--synthetic-htel-5tl.example/",
    );
    expect(httpsWebsite("https://synthetic-ho\u200btel.example/rooms")).toBe(
      "https://synthetic-hotel.example/rooms",
    );
  });

  it("reads an address typed without a scheme as https", () => {
    expect(httpsWebsite("www.synthetic-hotel.example")).toBe(
      "https://www.synthetic-hotel.example/",
    );
    expect(httpsWebsite("synthetic-hotel.example/weddings")).toBe(
      "https://synthetic-hotel.example/weddings",
    );
  });

  it("refuses http and every other scheme", () => {
    for (const link of [
      "http://synthetic-hotel.example",
      "ftp://synthetic-hotel.example",
      "javascript://synthetic-hotel.example",
      "mailto:sales@synthetic-hotel.example",
    ]) {
      expect(httpsWebsite(link), link).toBeNull();
    }
  });

  it("refuses an address that names a user, a port, an IP address or no real host", () => {
    for (const link of [
      "sales@synthetic-hotel.example",
      "https://user:secret@synthetic-hotel.example",
      "https://synthetic-hotel.example:8443",
      "https://192.0.2.10",
      "https://[2001:db8::1]",
      "https://localhost",
      "https://synthetic-hotel",
      "https://.example",
      "https://synthetic..example",
      "https://-synthetic.example",
      "https://synthetic-hotel.123",
      "https://",
      "",
      "   ",
    ]) {
      expect(httpsWebsite(link), link).toBeNull();
    }
  });

  it("refuses whitespace or a backslash inside, and an address longer than the catalogue keeps", () => {
    expect(httpsWebsite("https://synthetic hotel.example")).toBeNull();
    expect(httpsWebsite("https://synthetic-hotel.example\\rooms")).toBeNull();
    const long = `https://synthetic-hotel.example/${"a".repeat(WEBSITE_MAX_LENGTH)}`;
    expect(httpsWebsite(long)).toBeNull();
    const fits = `https://synthetic-hotel.example/${"a".repeat(WEBSITE_MAX_LENGTH - 32)}`;
    expect(fits).toHaveLength(WEBSITE_MAX_LENGTH);
    expect(httpsWebsite(fits)).toBe(fits);
  });

  it("measures the address as kept, so https:// added to a host typed alone counts", () => {
    const host = `${"a".repeat(WEBSITE_MAX_LENGTH - 15)}.example`;
    expect(host.length).toBeLessThanOrEqual(WEBSITE_MAX_LENGTH);
    expect(readHttpsWebsite(host)).toEqual({ problem: "too_long" });
    expect(readHttpsWebsite("http://synthetic-hotel.example")).toEqual({ problem: "not_https" });
    expect(readHttpsWebsite("synthetic-hotel.example")).toEqual({
      website: "https://synthetic-hotel.example/",
    });
  });
});

describe("isHotelWebAddress", () => {
  it("takes an address on a registered name, however it is typed", () => {
    for (const typed of [
      "lakeview.example",
      "http://www.lakeview.example/rooms",
      "stay.lakeview.example",
    ])
      expect(isHotelWebAddress(typed), typed).toBe(true);
  });

  it("refuses a hotel's name typed where its address goes", () => {
    for (const typed of ["lakeview", "http://lakeview", "Hotel Lake View", "localhost", ""])
      expect(isHotelWebAddress(typed), typed).toBe(false);
  });
});
