import type { FailedMessage } from "@ampm/core";

import { failure } from "../../test/api";
import { screen, within } from "../../test/render";
import { failures, NOW, showDeveloper } from "./developer.test-utils";

/* The Failures tab of the Developer page (D-452). Every person and message here is made up. */

jest.mock("expo-router", () => ({
  useRouter: () => ({ dismissTo: jest.fn(), setParams: jest.fn() }),
  useLocalSearchParams: () => ({ tab: "failures" }),
}));

const message: Omit<FailedMessage, "id" | "to" | "hadLeft"> = {
  ...{ templateKey: "proposal.shared", channel: "email", recipientType: "user" },
  writtenAt: NOW,
};

describe("what failed", () => {
  it("names each job in plain words, with what went wrong and whether it has worked since", async () => {
    await showDeveloper({
      failures: failures({
        jobs: [
          {
            ...{ name: "backup.pgbackrest", at: NOW, times: 3 },
            ...{ problem: "no space left", hasWorkedSince: false },
          },
          { name: "demo.restore", at: NOW, times: 1, problem: null, hasWorkedSince: true },
          { name: "crm.new_thing", at: NOW, times: 1, problem: null, hasWorkedSince: null },
        ],
      }),
    });
    const jobs = within(await screen.findByTestId("developer-failed-jobs"));
    expect(jobs.getByText("Copying the database")).toBeOnTheScreen();
    expect(jobs.getByText("no space left")).toBeOnTheScreen();
    expect(jobs.getByText("3 times")).toBeOnTheScreen();
    expect(jobs.getByText("Not yet")).toBeOnTheScreen();
    expect(jobs.getByText("Works again")).toBeOnTheScreen();
    expect(jobs.getByText("Crm new thing")).toBeOnTheScreen();
    expect(jobs.getByText("Not known")).toBeOnTheScreen();
  });

  it("says which message did not arrive, whom it was for and whether it had gone out", async () => {
    await showDeveloper({
      failures: failures({
        messages: [
          { ...message, id: "0192f3a0-7d3e-7b1a-9c2f-0000000000c1", to: "Asha Rao", hadLeft: true },
          {
            ...{ ...message, id: "0192f3a0-7d3e-7b1a-9c2f-0000000000c2" },
            ...{ to: null, recipientType: "guest", hadLeft: false },
          },
        ],
        messageCount: 60,
      }),
    });
    const messages = within(await screen.findByTestId("developer-failed-messages"));
    expect(messages.getByText("The newest 2 of 60.")).toBeOnTheScreen();
    expect(messages.getByText("Asha Rao")).toBeOnTheScreen();
    expect(messages.getByText("Came back")).toBeOnTheScreen();
    expect(messages.getByText("A guest")).toBeOnTheScreen();
    expect(messages.getByText("Never went out")).toBeOnTheScreen();
  });

  it("says so when nothing failed", async () => {
    await showDeveloper();
    expect(await screen.findByText("Nothing failed in the last 30 days.")).toBeOnTheScreen();
    expect(screen.getByText(/^Every message of the last 30 days arrived/)).toBeOnTheScreen();
    expect(screen.queryByText("The list may not be complete")).toBeNull();
  });

  it("says when the queue does not answer", async () => {
    await showDeveloper({ failures: failures({ isQueueHeard: false }) });
    expect(await screen.findByText("The list may not be complete")).toBeOnTheScreen();
  });

  it("is only for the Super Admin", async () => {
    await showDeveloper({ failures: failure("forbidden", 403) });
    expect(await screen.findByText("Only for the Super Admin")).toBeOnTheScreen();
  });
});
