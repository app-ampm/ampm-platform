import { fireEvent } from "@testing-library/react-native";

import { classes, renderWithProviders, screen } from "../../test/render";
import { Avatar } from "../avatar";
import { ChatComposer } from "./chat-composer";
import { MessageBubble } from "./message-bubble";
import { TypingIndicator } from "./typing-indicator";

describe("MessageBubble", () => {
  it("reads as one element: who, what, and the meta line", async () => {
    await renderWithProviders(
      <MessageBubble
        mine={false}
        body="Saturday works."
        meta="Ritu, 11:47"
        spokenSender="Ritu said"
        testID="bubble"
      />,
    );
    expect(screen.getByLabelText("Ritu said. Saturday works.. Ritu, 11:47")).toBeOnTheScreen();
    expect(screen.getByText("Ritu, 11:47")).toBeOnTheScreen();
  });

  it("sets the reader's own in from the left in brown, the other side's in from the right", async () => {
    await renderWithProviders(
      <>
        <MessageBubble mine body="Mine" testID="mine" />
        <MessageBubble mine={false} body="Theirs" testID="theirs" />
      </>,
    );
    expect(classes(screen.getByTestId("mine").props.className)).toContain("ml-6");
    expect(classes(screen.getByTestId("theirs").props.className)).toContain("mr-6");
  });

  it("sets who it is from before the other side's only, and never reads it out twice", async () => {
    const avatar = <Avatar name="Ritu Kapoor" size="sm" />;
    await renderWithProviders(
      <>
        <MessageBubble mine body="Mine" avatar={avatar} />
        <MessageBubble mine={false} body="Theirs" spokenSender="Ritu said" avatar={avatar} />
      </>,
    );
    expect(screen.getAllByText("RK", { includeHiddenElements: true })).toHaveLength(1);
    expect(screen.queryByRole("image", { name: "Ritu Kapoor" })).toBeNull();
    expect(screen.getByLabelText("Ritu said. Theirs")).toBeOnTheScreen();
  });
});

describe("TypingIndicator", () => {
  it("says who is typing, politely", async () => {
    await renderWithProviders(<TypingIndicator name="Ritu" testID="typing" />);
    expect(screen.getByLabelText("Ritu is typing")).toHaveProp("accessibilityLiveRegion", "polite");
  });

  it("says only that someone is typing when no name is known", async () => {
    await renderWithProviders(<TypingIndicator />);
    expect(screen.getByLabelText("Typing")).toBeOnTheScreen();
  });
});

describe("ChatComposer", () => {
  it("sends the trimmed message, and refuses a blank one", async () => {
    const onSend = jest.fn();
    const { rerender } = await renderWithProviders(
      <ChatComposer value="   " onChangeText={() => undefined} onSend={onSend} />,
    );
    expect(screen.getByTestId("chat-composer-send")).toBeDisabled();
    await rerender(
      <ChatComposer value="  Hello  " onChangeText={() => undefined} onSend={onSend} />,
    );
    await fireEvent.press(screen.getByTestId("chat-composer-send"));
    expect(onSend).toHaveBeenCalledWith("Hello");
  });

  it("passes the typed text up, and holds Send while a send is under way", async () => {
    const onChangeText = jest.fn();
    await renderWithProviders(
      <ChatComposer value="Hi" onChangeText={onChangeText} onSend={() => undefined} sending />,
    );
    await fireEvent.changeText(screen.getByLabelText("Message"), "Hi there");
    expect(onChangeText).toHaveBeenCalledWith("Hi there");
    expect(screen.getByTestId("chat-composer-send")).toBeDisabled();
  });

  it("names its field for what it writes, where that is no message", async () => {
    await renderWithProviders(
      <ChatComposer
        value=""
        onChangeText={() => undefined}
        onSend={() => undefined}
        label="A note for the team"
      />,
    );
    expect(screen.getByLabelText("A note for the team")).toBeOnTheScreen();
    expect(screen.queryByLabelText("Message")).toBeNull();
  });

  it("is a bar at a screen's foot, or a field with a named Send for comments on a card", async () => {
    const composer = (look?: "bar" | "pill") => (
      <ChatComposer
        value="Hi"
        onChangeText={() => undefined}
        onSend={() => undefined}
        look={look}
      />
    );
    const root = () => classes(screen.getByTestId("chat-composer").props.className);
    const field = () => classes(screen.getByLabelText("Message").props.className);
    const { rerender } = await renderWithProviders(composer());
    expect(root()).not.toContain("bg-track");
    expect(field()).toEqual(expect.arrayContaining(["bg-field", "border-field-line"]));
    await rerender(composer("pill"));
    expect(field()).toEqual(expect.arrayContaining(["bg-field", "border-field-line"]));
    expect(screen.getByText("Send")).toBeOnTheScreen();
  });

  it("is a panel with its tools and a named Send for the team at a desk", async () => {
    const onSend = jest.fn();
    await renderWithProviders(
      <ChatComposer
        look="desk"
        value="It’s per room, per night."
        onChangeText={() => undefined}
        onSend={onSend}
        sendLabel="Send to Rohit"
        tools={<Avatar name="Tools" />}
      />,
    );
    expect(classes(screen.getByTestId("chat-composer").props.className)).toContain(
      "bg-surface-elevated",
    );
    expect(screen.getByRole("image", { name: "Tools" })).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole("button", { name: "Send to Rohit" }));
    expect(onSend).toHaveBeenCalledWith("It’s per room, per night.");
  });

  it("is a cream field on a paper footer for the team on a phone", async () => {
    await renderWithProviders(
      <ChatComposer
        look="paper"
        value="Hi"
        onChangeText={() => undefined}
        onSend={() => undefined}
      />,
    );
    expect(classes(screen.getByLabelText("Message").props.className)).toContain("bg-field");
  });
});
