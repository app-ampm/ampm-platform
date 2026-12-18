import { describe, expect, it } from "vitest";

import { staffEnquiriesPath } from "./use-staff-enquiries";

describe("the dashboard's links (D-233)", () => {
  it("asks the queue for the enquiries waiting on AMPM", () => {
    expect(staffEnquiriesPath({ waiting: "ampm" })).toBe(
      "/consultancy-admin/enquiries?waiting=ampm",
    );
  });
});
