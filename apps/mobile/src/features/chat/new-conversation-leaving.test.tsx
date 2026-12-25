import { formRound } from "@ampm/ui/testing";

import { fireEvent, screen, waitFor, within } from "expo-router/testing-library";
import { Text } from "react-native";

import NewChat from "@/app/portal/chat/new";

import { ok, routedFetch } from "../../test/api";
import { renderPages } from "../../test/router";
import { conversation, CONVERSATION_ID } from "./chat.fixtures";

const PAGES = { "portal/chat/new": NewChat, "portal/chat/[id]": () => <Text>The chat</Text> };
const open = () =>
  renderPages(
    { ...PAGES, "portal/chat/index": () => <Text>Every chat</Text> },
    {
      initialUrl: "/portal/chat/new",
      fetchImpl: routedFetch({ "/chat/conversations": () => ok(conversation()) }),
    },
  );
const press = (name: string) => fireEvent.press(screen.getByRole("button", { name }));

describe("NewConversationScreen: leaving", () => {
  it("asks before a message is lost, and goes on without asking once it is sent", async () => {
    const app = await open();
    await fireEvent.changeText(screen.getByTestId("new-chat-body"), "Can we visit on Sunday?");
    await press("Back");
    expect(screen.getByText("Leave without saving?")).toBeOnTheScreen();
    await press("Stay here");
    expect(screen.getByTestId("new-chat-body")).toHaveDisplayValue("Can we visit on Sunday?");
    await fireEvent.changeText(screen.getByTestId("new-chat-subject"), "A visit");
    await press("Send to AMPM");
    await waitFor(() => expect(app.getPathname()).toBe(`/portal/chat/${CONVERSATION_ID}`));
    expect(screen.queryByText("Leave without saving?")).toBeNull();
  });

  it("keeps Send with the message, for a phone's keyboard", async () => {
    await open();
    const form = within(formRound(screen.getByTestId("new-chat-body")));
    expect(form.getByTestId("new-chat-send")).toBeOnTheScreen();
  });

  it("goes straight back while nothing is written", async () => {
    const app = await open();
    await press("Back");
    expect(app.getPathname()).toBe("/portal/chat");
  });
});
