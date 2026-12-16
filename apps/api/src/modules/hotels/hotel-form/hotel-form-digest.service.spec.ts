import { describe, expect, it } from "vitest";

import type { DigestFigures } from "./hotel-form-digest.repository.js";
import { digestHasNews, digestVariables } from "./hotel-form-digest.service.js";

const QUIET: DigestFigures = {
  created: 0,
  codes: 0,
  submitted: 0,
  changesRequested: 0,
  merged: 0,
  reminders: 0,
  corrections: 0,
  withdrawals: 0,
  waiting: 0,
  inReview: 0,
  expiringSoon: 0,
};

describe("the daily digest's words", () => {
  it("has news when anything happened or is waiting, and none on a quiet day", () => {
    expect(digestHasNews(QUIET)).toBe(false);
    expect(digestHasNews({ ...QUIET, waiting: 1 })).toBe(true);
    expect(digestHasNews({ ...QUIET, reminders: 2 })).toBe(true);
  });

  it("gives every figure as text and the link into the requests' inbox", () => {
    const variables = digestVariables({ ...QUIET, submitted: 3 }, "https://app.example.test");
    expect(variables.submitted).toBe("3");
    expect(variables.expiringSoon).toBe("0");
    expect(variables.link).toBe("https://app.example.test/hotels-admin/requests");
    expect(Object.keys(variables)).toHaveLength(Object.keys(QUIET).length + 1);
  });
});
