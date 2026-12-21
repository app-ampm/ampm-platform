import { describe, expect, it, vi } from "vitest";

import type { AppLogger } from "../../../common/logger.service.js";
import type { Env } from "../../../env.js";
import type { NotificationService } from "../../admin/notification/notification.service.js";
import { DemoGrantedEmail } from "./demo-granted-email.js";

const LEAD = { id: "lead-1", name: "Ira", email: "ira@example.com" };

function build(queue = vi.fn(async (_notice: unknown) => ({ suppressed: true }) as const)) {
  const warn = vi.fn();
  const service = new DemoGrantedEmail(
    { queue } as unknown as NotificationService,
    { warn } as unknown as AppLogger,
    { WEB_APP_URL: "https://app.example.test" } as Env,
  );
  return { service, queue, warn };
}

describe("DemoGrantedEmail (D-250)", () => {
  it("emails the prospect the way in to their demo", async () => {
    const { service, queue } = build();
    await service.send(LEAD);
    expect(queue).toHaveBeenCalledWith(
      expect.objectContaining({
        recipientType: "external",
        recipientAddress: "ira@example.com",
        channel: "email",
        templateKey: "crm.demo_granted",
        variables: { name: "Ira", link: "https://app.example.test/sign-in" },
      }),
    );
  });

  it("sends nothing to a lead with no email", async () => {
    const { service, queue } = build();
    await service.send({ ...LEAD, email: null });
    expect(queue).not.toHaveBeenCalled();
  });

  it("never fails the grant", async () => {
    const { service, warn } = build(
      vi.fn(async () => {
        throw new Error("redis down");
      }),
    );
    await expect(service.send(LEAD)).resolves.toBeUndefined();
    expect(warn).toHaveBeenCalledWith("crm.demo_granted.not_sent", expect.anything());
  });
});
