// @vitest-environment jsdom
import { act } from "react";
import { byId, mount } from "@ampm/web-forms/testing";
import { expect, it, vi } from "vitest";

import { AccessHelpForm } from "./access-help/access-help-form";
import { ContactForm } from "./contact-form";

/* Where the keyboard goes when a form of the site is sent with something missing (D-268). */

vi.mock("./bot-check/use-bot-check", () => ({
  useBotCheck: () => ({
    ref: () => undefined,
    check: { status: "passed", token: "test-token" },
    token: "test-token",
    reset: () => undefined,
  }),
}));

async function send(host: HTMLElement): Promise<void> {
  const form = host.querySelector("form");
  await act(async () =>
    form?.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true })),
  );
}

it("goes to the first field an enquiry still needs, and says so in plain words", async () => {
  const { host, unmount } = await mount(
    <ContactForm
      intro={null}
      receivedArt={null}
      destinations={[]}
      initialRequestedDemo={false}
      isChatAnchor={false}
    />,
  );
  await send(host);
  expect(document.activeElement).toBe(byId("name"));
  expect(byId("name-error").textContent).toBe("Enter your name");
  unmount();
});

it("does the same on the access help form", async () => {
  const { host, unmount } = await mount(
    <AccessHelpForm intro={null} footer={null} picture={null} receivedArt={null} />,
  );
  await send(host);
  expect(document.activeElement).toBe(byId("name"));
  expect(byId("message-error").textContent).toBe("Tell us what happens when you sign in");
  unmount();
});
