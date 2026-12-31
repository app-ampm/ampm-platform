// @vitest-environment jsdom
import { DEMO_REQUEST_ERRORS } from "@ampm/core";
import { act } from "react";
import { buttonNamed, byId, mount, press, type Mounted } from "@ampm/web-forms/testing";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { answering, refusal, settle, typeInto, type Call } from "@/lib/page.test-utils";

import { ContactForm } from "./contact-form";
import { ENQUIRY_COPY } from "./contact/enquiry-copy";

/* The demo asked for on /contact, from the form to the portal, with nobody at AMPM in between (D-442, AC-01.3). */

vi.mock("./bot-check/use-bot-check", () => ({
  useBotCheck: () => ({
    ref: () => undefined,
    check: { status: "passed", token: "test-token" },
    token: "test-token",
    reset: () => undefined,
  }),
}));
const leave = vi.hoisted(() => ({ leaveTo: vi.fn() }));
vi.mock("@/lib/leave-to", () => leave);

const ID = "0192f1a0-0000-7000-8000-000000000001";
const ASK = "/crm/demo-requests";
const AGAIN = `${ASK}/${ID}/code`;
const VERIFY = `${ASK}/${ID}/verify`;
const SENT = {
  requestId: ID,
  expiresInSeconds: 300,
  resendAfterSeconds: 0,
  by: ["whatsapp", "email"],
};
const ENTRY = "one-time-entry";

let page: Mounted;
const words = () => page.host.textContent ?? "";
const heading = () => page.host.querySelector("h1")?.textContent;
const pressed = async (name: string) => {
  await press(buttonNamed(page.host, name));
  await settle();
};
async function send(): Promise<void> {
  const form = page.host.querySelector("form");
  await act(async () =>
    form?.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true })),
  );
  await settle();
}
async function asked(answers: Parameters<typeof answering>[0] = {}): Promise<Call[]> {
  const calls = answering({ [ASK]: SENT, [VERIFY]: { outcome: "open", entry: ENTRY }, ...answers });
  await typeInto(byId("name"), "Ananya Rao");
  await typeInto(byId("phone"), "+44 7911 123456");
  await typeInto(byId("email"), "Ananya@example.com");
  await send();
  return calls;
}
async function code(typed: string): Promise<void> {
  await typeInto(byId("demo-code"), typed);
  await send();
}

beforeEach(async () => {
  leave.leaveTo.mockClear();
  // The page keeps the `fetch` it began with, so the stand-in is there first.
  answering({});
  page = await mount(
    <ContactForm
      intro={null}
      aside={null}
      receivedArt={null}
      destinations={[]}
      initialRequestedDemo
      isChatAnchor={false}
    />,
  );
});
afterEach(() => {
  page.unmount();
  vi.unstubAllGlobals();
});

describe("asking for the demo", () => {
  it("sends the code to the mobile and the email, and says where it went", async () => {
    const [call] = await asked();
    expect(call).toMatchObject({
      path: ASK,
      body: { phone: "+447911123456", email: "ananya@example.com", requestedDemo: true },
      bearer: null,
    });
    expect(heading()).toBe("Enter your code");
    expect(words()).toContain(
      "We sent a 6-digit code to +44 7911123456 on WhatsApp and ananya@example.com by email.",
    );
    expect(document.activeElement).toBe(byId("demo-code"));
  });

  it("opens the demo with the right code and goes there by itself", async () => {
    const calls = await asked();
    await code("482 917");
    expect(calls.at(-1)).toMatchObject({ path: VERIFY, body: { code: "482917" } });
    expect(heading()).toBe("Your demo is open, Ananya.");
    expect(leave.leaveTo).toHaveBeenCalledWith(`http://localhost:8082/demo#token=${ENTRY}`);
    const link = [...page.host.querySelectorAll("a")].find((a) => a.textContent === "Open my demo");
    expect(link?.getAttribute("href")).toBe(`http://localhost:8082/demo#token=${ENTRY}`);
  });

  it("asks for the email of somebody who gave only a mobile, and sends nothing (AC-01.3)", async () => {
    const calls = answering({ [ASK]: SENT });
    await typeInto(byId("name"), "Ananya Rao");
    await typeInto(byId("phone"), "+44 7911 123456");
    await send();
    expect(calls).toEqual([]);
    expect(byId("email-error").textContent).toBe(
      "Enter a full email address, such as name@email.com",
    );
    expect(document.activeElement).toBe(byId("email"));
    expect(byId("name")).toHaveProperty("value", "Ananya Rao");
  });

  it("says on its field what the API refuses there, and keeps the form", async () => {
    const message = "Enter a full email address, such as name@email.com";
    await asked({
      [ASK]: refusal({
        status: 400,
        code: "validation_failed",
        message: "Validation failed",
        details: [{ path: "email", message }],
      }),
    });
    expect(byId("email-error").textContent).toBe(message);
    expect(document.activeElement).toBe(byId("email"));
    expect(byId("name")).toHaveProperty("value", "Ananya Rao");
  });

  it("says that the security check was refused, which no field can say", async () => {
    await asked({
      [ASK]: refusal({
        status: 400,
        code: "validation_failed",
        message: "Validation failed",
        details: [{ path: "botToken", message: "Complete the bot check to continue" }],
      }),
    });
    expect(page.host.querySelector('[role="alert"]')?.textContent).toBe(
      ENQUIRY_COPY.botCheckRefused,
    );
    expect(byId("name")).toHaveProperty("value", "Ananya Rao");
  });

  it("says in the API's words that a number has had too many codes", async () => {
    const message = DEMO_REQUEST_ERRORS.tooMany;
    await asked({ [ASK]: refusal({ status: 429, code: "rate_limited", message }) });
    expect(page.host.querySelector('[role="alert"]')?.textContent).toBe(message);
    expect(buttonNamed(page.host, "Send me a code").disabled).toBe(false);
  });
});

describe("the code", () => {
  it("says a wrong one on the field, and lets it be typed again", async () => {
    const message = DEMO_REQUEST_ERRORS.invalidCode;
    const calls = await asked({
      [VERIFY]: refusal({ status: 401, code: "unauthenticated", message }),
    });
    await code("111111");
    expect(byId("demo-code-error").textContent).toBe(message);
    expect(leave.leaveTo).not.toHaveBeenCalled();
    await code("22");
    expect(byId("demo-code-error").textContent).toBe("Enter the 6-digit code");
    expect(calls.filter((call) => call.path === VERIFY)).toHaveLength(1);
  });

  it("sends another, and says the last one no longer works", async () => {
    const calls = await asked({ [AGAIN]: SENT });
    await typeInto(byId("demo-code"), "111111");
    await pressed("Send a new code");
    expect(calls.at(-1)?.path).toBe(AGAIN);
    expect(words()).toContain("We sent you a new code. The last one no longer works.");
    expect(byId("demo-code")).toHaveProperty("value", "");
  });

  it("goes back to correct the details, which stand in for the first ones", async () => {
    const calls = await asked();
    await pressed("Change my details");
    expect(byId("phone")).toHaveProperty("value", "7911 123456");
    await typeInto(byId("phone"), "7911 123457");
    await send();
    expect(calls.at(-1)).toMatchObject({
      path: ASK,
      body: { phone: "+447911123457", replaces: ID },
    });
    expect(heading()).toBe("Enter your code");
  });

  it("brings the form back once the request has had all its codes", async () => {
    const message = DEMO_REQUEST_ERRORS.startAgain;
    await asked({ [AGAIN]: refusal({ status: 409, code: "conflict", message }) });
    await pressed("Send a new code");
    expect(words()).toContain(message);
    expect(byId("name")).toHaveProperty("value", "Ananya Rao");
  });
});

describe("what the code led to", () => {
  it("sends a client to their own account", async () => {
    await asked({ [VERIFY]: { outcome: "client" } });
    await code("482917");
    expect(heading()).toBe("You already have an account, Ananya.");
    expect(leave.leaveTo).not.toHaveBeenCalled();
    expect(page.host.querySelector('a[href="http://localhost:8082/sign-in"]')?.textContent).toBe(
      "Sign in",
    );
  });

  it("says that AMPM will ring about a demo it ended", async () => {
    await asked({ [VERIFY]: { outcome: "ended" } });
    await code("482917");
    expect(words()).toContain(
      "Someone from AMPM will call you on +44 7911123456 to open it again.",
    );
    expect(leave.leaveTo).not.toHaveBeenCalled();
  });
});

it("still sends an enquiry without the demo, and asks for no code", async () => {
  await press(byId("requestedDemo"));
  const calls = await asked({ "/crm/enquiries": { firstName: "Ananya" } });
  expect(calls.map((call) => call.path)).toEqual(["/crm/enquiries"]);
  expect(heading()).toBe("Thank you, Ananya.");
});
