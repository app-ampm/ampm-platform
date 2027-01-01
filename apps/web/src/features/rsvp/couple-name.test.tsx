// @vitest-environment jsdom
import { mount, type Mounted } from "@ampm/web-forms/testing";
import { afterEach, describe, expect, it } from "vitest";

import { CoupleName, coupleSize } from "./couple-name";

/* A wedding's name as its guests see it. The names are invented. */

let page: Mounted | null = null;
afterEach(() => page?.unmount());

describe("a wedding's name", () => {
  it("is read as it was written, on two lines or on one", async () => {
    page = await mount(<CoupleName name="Rhea & Aarav" />);
    expect(page.host.textContent).toBe("Rhea & Aarav");
    expect(page.host.querySelector("br")).not.toBeNull();
    page.unmount();
    page = await mount(<CoupleName name="Rhea & Aarav" isOneLine />);
    expect(page.host.innerHTML).not.toContain("<br");
    expect(page.host.textContent).toBe("Rhea & Aarav");
  });

  it("stays whole where it isn't two people's", async () => {
    for (const name of ["The Kapoor wedding", "Rhea & Aarav & Kiran", "Rhea and Aarav"]) {
      page = await mount(<CoupleName name={name} />);
      expect(page.host.innerHTML).toBe(name.replaceAll("&", "&amp;"));
      page.unmount();
    }
  });

  it("stands smaller the longer its longer line is", () => {
    const sizes = ["Ananya & Kabir", "Priyadarshini & Om", "Venkatanarasimha & Alexandria"].map(
      (name) => coupleSize(name, "invitation"),
    );
    expect(new Set(sizes).size).toBe(3);
    expect(sizes[0]).toContain("lg:text-8xl");
    expect(coupleSize("The Kapoor and Mehrotra wedding", "beside")).toBe("text-3xl xl:text-4xl");
  });
});
