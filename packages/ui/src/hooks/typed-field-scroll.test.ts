import { scrollToFollow, scrollToKeep, scrollToReveal, scrollToShow } from "./typed-field-scroll";

describe("scrollToReveal", () => {
  const view = { offset: 100, viewport: 300 };

  it("leaves a box alone that shows, with 16 under it", () => {
    expect(scrollToReveal({ y: 200, height: 96 }, view)).toBeNull();
    expect(scrollToReveal({ y: 288, height: 96 }, view)).toBeNull();
  });

  it("brings a box from below the fold just above it, 16 clear", () => {
    expect(scrollToReveal({ y: 500, height: 96 }, view)).toBe(500 + 96 + 16 - 300);
  });

  it("shows a box taller than the room from its top, and leaves one that is being read further down", () => {
    expect(scrollToReveal({ y: 300, height: 900 }, view)).toBe(284);
    expect(scrollToReveal({ y: 50, height: 900 }, view)).toBeNull();
  });

  it("does nothing before the list is measured", () => {
    expect(scrollToReveal({ y: 500, height: 96 }, { offset: 0, viewport: 0 })).toBeNull();
  });
});

describe("scrollToFollow", () => {
  const view = { offset: 100, viewport: 300 };

  it("follows a box that showed to its foot, even with nothing under it", () => {
    const before = { y: 304, height: 96 };
    expect(scrollToFollow({ y: 304, height: 120 }, before, view)).toBe(304 + 120 + 16 - 300);
  });

  it("follows a box whose last line showed, with only the space under that line out of view", () => {
    const before = { y: 100, height: 312 };
    expect(scrollToFollow({ y: 100, height: 336 }, before, view)).toBe(100 + 336 + 16 - 300);
  });

  it("stays where it is for a box that went on out of view, or that still fits", () => {
    expect(scrollToFollow({ y: 200, height: 324 }, { y: 200, height: 300 }, view)).toBeNull();
    expect(scrollToFollow({ y: 200, height: 120 }, { y: 200, height: 96 }, view)).toBeNull();
    expect(scrollToFollow({ y: 304, height: 120 }, null, view)).toBeNull();
  });
});

describe("scrollToShow", () => {
  const view = { offset: 0, viewport: 400 };
  const field = { y: 500, height: 50 };

  it("is the box alone when it is in no form", () => {
    expect(scrollToShow({ field, form: null }, view)).toBe(500 + 50 + 16 - 400);
  });

  it("goes on to the button when that and the words over the box fit together", () => {
    const form = { y: 100, height: 772, showsFromTop: false };
    expect(scrollToShow({ field, form }, { ...view, viewport: 432 })).toBe(872 + 16 - 432);
    // One less and the words over the box would go: the box alone.
    expect(scrollToShow({ field, form }, { ...view, viewport: 431 })).toBe(500 + 50 + 16 - 431);
  });

  it("counts out what stands over the top of the list", () => {
    const form = { y: 100, height: 772, showsFromTop: false };
    expect(scrollToShow({ field, form }, { ...view, viewport: 432, above: 47 })).toBe(
      500 + 50 + 16 - 432,
    );
  });

  it("shows from its top a form with something to read in it, and never without the box", () => {
    const form = { y: 300, height: 700, showsFromTop: true };
    expect(scrollToShow({ field, form }, view)).toBe(300 - 16);
    expect(scrollToShow({ field: { y: 800, height: 50 }, form }, view)).toBe(850 + 16 - 400);
  });
});

describe("scrollToKeep", () => {
  const view = { offset: 300, viewport: 400 };
  const before = {
    field: { y: 500, height: 50 },
    form: { y: 400, height: 280, showsFromTop: false },
  };

  it("follows a button that showed, and leaves one that did not", () => {
    const now = { ...before, form: { ...before.form, height: 340 } };
    expect(scrollToKeep(now, before, view)).toBe(740 + 16 - 400);
    expect(scrollToKeep(now, before, { ...view, offset: 200 })).toBeNull();
  });

  it("stays with the box when so much came under it that both no longer fit", () => {
    const now = { ...before, form: { ...before.form, height: 900 } };
    expect(scrollToKeep(now, before, view)).toBeNull();
  });
});
