import { conversation } from "../chat/chat.fixtures";
import {
  enquiryFixture,
  HOTEL_NAME,
  ME_ID,
} from "../consultancy-admin/consultancy-admin.test-utils";
import { PARKING, PRIYA, SONGS } from "../wedding-requests/wedding-requests.test-utils";
import {
  chatItem,
  enquiryItem,
  inboxSpoken,
  inboxSubtitle,
  kindAndHolder,
  longestFirst,
  requestItem,
  waitedFor,
} from "./inbox.format";

const NOW = new Date("2026-11-06T06:30:00.000Z");
const ago = (minutes: number) => new Date(NOW.getTime() - minutes * 60_000).toISOString();
const reading = { now: NOW, readerId: ME_ID, alertMinutes: 15, canAnswer: true };

const chat = (minutes: number, assignee: { id: string; name: string } | null = null) =>
  conversation({
    status: "open",
    assignee,
    lastMessage: { senderType: "client", body: "Is March free?", createdAt: ago(minutes) },
    lastMessageAt: ago(minutes),
  });

describe("a row of the inbox", () => {
  it("is a chat with what the client wrote, late once nobody has taken it in time", () => {
    const waiting = chat(41);
    expect(chatItem(waiting, reading)).toMatchObject({
      kind: "chat",
      who: waiting.accountName,
      line: "Is March free?",
      holder: null,
      isLate: true,
      href: { pathname: "/chat/[id]", params: { id: waiting.id, from: "inbox" } },
    });
    expect(chatItem(chat(12), reading).isLate).toBe(false);
    expect(chatItem(chat(41, PRIYA), reading)).toMatchObject({ holder: "Priya", isLate: false });
  });

  it("is an enquiry with its hotel and dates, however long never late", () => {
    const enquiry = enquiryFixture({
      status: "submitted",
      submittedAt: ago(26 * 60),
      assignedUserId: null,
      assignedUserName: null,
    });
    const item = enquiryItem(enquiry, reading);
    expect(item).toMatchObject({ kind: "enquiry", holder: null, isLate: false });
    expect(item.line).toMatch(new RegExp(`^${HOTEL_NAME}, .*guests$`));
    expect(item.href).toBe(`/enquiries/${enquiry.id}?stage=waiting&from=inbox`);
    expect(waitedFor(item, NOW)).toBe("1 d");
  });

  it("says when the hotel has answered an enquiry", () => {
    const answered = enquiryFixture({ status: "response_received" });
    expect(enquiryItem(answered, reading).line).toBe(`${HOTEL_NAME} has answered`);
  });

  it("is a request with its wedding, and the reader's own is theirs", () => {
    expect(requestItem(PARKING, reading)).toMatchObject({
      kind: "request",
      who: "Ananya & Kabir",
      line: "Is there parking for sixty cars?",
      holder: null,
    });
    expect(requestItem(SONGS, { readerId: PRIYA.id }).holder).toBe("You");
    expect(requestItem(SONGS, reading).holder).toBe("Priya");
  });
});

describe("the words of the inbox", () => {
  it("puts the longest wait first, whatever its kind", () => {
    const [short, long] = [chatItem(chat(5), reading), requestItem(PARKING, reading)];
    expect(longestFirst([short, long]).map(({ kind }) => kind)).toEqual(["request", "chat"]);
  });

  it("says who has it", () => {
    expect(kindAndHolder({ kind: "enquiry", holder: "Sonal" })).toBe("Enquiry, with Sonal");
    expect(kindAndHolder({ kind: "chat", holder: "You" })).toBe("Chat, with you");
    expect(kindAndHolder({ kind: "request", holder: null })).toBe("Request, nobody yet");
  });

  it("reads a row as one sentence, and says that it is late", () => {
    const waiting = chat(41);
    expect(inboxSpoken(chatItem(waiting, reading), NOW)).toBe(
      `${waiting.accountName}. Is March free?. Chat, nobody yet. Late, waiting 41 min`,
    );
  });

  it("says what the list holds, or how many chats are late", () => {
    expect(inboxSubtitle(["chat"], 0)).toBe("Chats, the longest wait first");
    expect(inboxSubtitle(["chat", "enquiry", "request"], 0)).toBe(
      "Chats, enquiries and families’ requests, the longest wait first",
    );
    expect(inboxSubtitle(["chat", "enquiry"], 1)).toBe("One chat is late");
    expect(inboxSubtitle(["chat", "enquiry"], 2)).toBe("Two chats are late");
  });
});
