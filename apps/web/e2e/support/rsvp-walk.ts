import { expect, type Page } from "@playwright/test";

import type { GuestHousehold } from "./guests-api";
import { SITE_URL } from "./local-api";
import { madeUpPassport } from "./made-up-passport";

/*
 * A guest's way through every page of a reply (GR-01 to GR-09), in either language, stopping at each for the test to look
 * at it as it stands (AC-16.1, AC-16.2, AC-16.4; D-371). The words are written out here: they are what a guest reads.
 */

export type WalkLanguage = "en" | "hi";

const EN = {
  reply: "Reply to the invitation",
  notice: "Privacy notice",
  yes: "Yes, that’s us",
  add: "Add somebody",
  theirName: "Their name",
  addThem: "Add them",
  toMeals: "Next, meals",
  toTravel: "Next, how you travel",
  there: "The way there",
  flight: "Flight",
  number: /Flight number/u,
  arrives: /Day you arrive/u,
  car: "Pick us up at the airport",
  room: "Do you need a room?",
  yesPlease: "Yes",
  wishes: "Who shares, or anything you’d like",
  toCheck: "Next, check it all",
  asked: "Pick us up at the airport",
  eats: (name: string) => `What ${name} eats`,
  veg: "Veg",
  need: "Add an allergy or need, for Rohan",
  allergies: "Allergies, or food to avoid",
  ask: "Ask the RSVP team",
  send: "Send our reply",
  onTheList: "All three of you are on the list.",
  sendId: "Send the ID",
  whose: "Whose ID is it?",
  kind: "What are you sending?",
  passport: "Passport",
  lastFour: "Last 4 characters of its number",
  agrees: /agrees that AMPM keeps this ID/u,
  gotIt: "We have Rohan’s ID. Now the next one.",
  correct: "Ask for a correction",
  message: "Your message",
  sendMessage: "Send to the RSVP team",
  thanked: "The RSVP team has your message",
  name: "Your name",
  phone: "Mobile number",
  find: "Find my invitation",
  code: "6-digit code",
  open: "Open my invitation",
  noCode: "I didn’t get a code",
  held: "We’ll confirm your invitation",
  gone: "This link has stopped working",
  newLink: "Get a new link",
  noLink: "Open your invitation",
};

const HI: typeof EN = {
  reply: "निमंत्रण का जवाब दें",
  notice: "गोपनीयता की सूचना",
  yes: "हाँ, यह हम हैं",
  add: "किसी को जोड़ें",
  theirName: "उनका नाम",
  addThem: "जोड़ें",
  toMeals: "आगे, खाना",
  toTravel: "आगे, आपका सफ़र",
  there: "आने का सफ़र",
  flight: "फ़्लाइट",
  number: /फ़्लाइट नंबर/u,
  arrives: /पहुँचने का दिन/u,
  car: "हमें हवाई अड्डे से गाड़ी चाहिए",
  room: "क्या आपको कमरा चाहिए?",
  yesPlease: "हाँ",
  wishes: "कौन साथ रहेगा, या और कुछ जो आप चाहें",
  toCheck: "आगे, सब जाँचें",
  asked: "हमें हवाई अड्डे से गाड़ी चाहिए",
  eats: (name) => `${name} का खाना`,
  veg: "शाकाहारी",
  need: "एलर्जी या ज़रूरत बताएँ, Rohan के लिए",
  allergies: "एलर्जी, या जो खाना नहीं देना है",
  ask: "RSVP टीम से पूछें",
  send: "हमारा जवाब भेजें",
  onTheList: "आप तीनों के नाम सूची में हैं।",
  sendId: "पहचान पत्र भेजें",
  whose: "यह किसका पहचान पत्र है?",
  kind: "आप क्या भेज रहे हैं?",
  passport: "पासपोर्ट",
  lastFour: "उसके नंबर के आख़िरी 4 अक्षर",
  agrees: /AMPM इसे चेक-इन के लिए रखे/u,
  gotIt: "Rohan का पहचान पत्र हमें मिल गया है। अब अगला।",
  correct: "RSVP टीम को बताएँ",
  message: "आपका संदेश",
  sendMessage: "RSVP टीम को भेजें",
  thanked: "RSVP टीम को आपका संदेश मिल गया है",
  name: "आपका नाम",
  phone: "मोबाइल नंबर",
  find: "मेरा निमंत्रण ढूँढें",
  code: "6 अंकों का कोड",
  open: "मेरा निमंत्रण खोलें",
  noCode: "मुझे कोड नहीं मिला",
  held: "हम आपके निमंत्रण की पुष्टि करेंगे",
  gone: "यह लिंक अब काम नहीं करता",
  newLink: "नया लिंक पाएँ",
  noLink: "अपना निमंत्रण खोलें",
};

export const WALK_WORDS = { en: EN, hi: HI } as const;

/** Looks at one page as it stands; `at` names it for whoever reads a failure. */
export type LookAt = (at: string) => Promise<void>;

export interface Walk {
  readonly page: Page;
  readonly household: GuestHousehold;
  readonly language: WalkLanguage;
  readonly look: LookAt;
}

const press = (page: Page, name: string) => page.getByRole("button", { name, exact: true }).click();
const heading = (page: Page, name: string) => page.getByRole("heading", { level: 1, name });

/** Opens a link, in Hindi by its switch. */
async function opened(page: Page, url: string, language: WalkLanguage): Promise<void> {
  await page.goto(url);
  if (language === "hi") await press(page, "हिन्दी");
  await expect(page.locator("html")).toHaveAttribute("lang", language);
}

/** From the invitation to what everybody eats, bringing Priya along. */
async function toMeals({ page, household, language, look }: Walk): Promise<void> {
  const words = WALK_WORDS[language];
  await opened(page, household.own.url, language);
  await look("the invitation");
  await page.getByText(words.notice, { exact: true }).click();
  await look("the privacy notice");
  await press(page, words.reply);
  await expect(page.getByText("The Kapoor household")).toBeVisible();
  await look("is this you");
  await press(page, words.yes);
  await press(page, words.add);
  await look("who comes to what");
  await page.getByLabel(words.theirName).fill("Priya Nair");
  await press(page, words.addThem);
  await press(page, words.toMeals);
}

/** The meals, with what is missing and with a need. */
async function toTravel({ page, language, look }: Walk): Promise<void> {
  const words = WALK_WORDS[language];
  await press(page, words.toTravel);
  await look("the meals, not all said");
  for (const name of ["Rohan", "Meera", "Priya Nair"]) {
    const group = page.getByRole("group", { name: words.eats(name) });
    await group.getByRole("radio", { name: words.veg, exact: true }).check();
  }
  await press(page, words.need);
  await page.getByLabel(words.allergies).fill("Peanuts");
  await look("an allergy");
  await press(page, words.toTravel);
}

/** The journey, with what is missing, and the room; and the reply as it goes out. */
async function toCheck({ page, language, look }: Walk): Promise<void> {
  const words = WALK_WORDS[language];
  const there = page.getByRole("group", { name: words.there });
  await there.getByRole("radio", { name: words.flight, exact: true }).check();
  await there.getByRole("textbox", { name: words.number }).fill("6E 2131");
  await press(page, words.toCheck);
  await look("the journey, not all said");
  const day = there.getByLabel(words.arrives);
  await day.fill((await day.getAttribute("max")) ?? "");
  await there.getByRole("checkbox", { name: words.car }).check();
  await page
    .getByRole("group", { name: words.room })
    .getByRole("radio", { name: words.yesPlease, exact: true })
    .check();
  await page.getByLabel(words.wishes).fill("Savitri needs the ground floor");
  await look("the journey and the room");
  await press(page, words.toCheck);
  await expect(page.getByText(words.asked)).toBeVisible();
  await expect(page.getByRole("button", { name: words.send })).toBeVisible();
  await look("the check");
}

/** An ID for the hotel: with nothing said, filled in, and sent; and back to the thank you. */
async function sendId({ page, language, look }: Walk): Promise<void> {
  const words = WALK_WORDS[language];
  await page.getByRole("link", { name: words.sendId }).click();
  await press(page, words.sendId);
  await expect(page.getByLabel(words.whose)).toBeFocused();
  await look("an ID, nothing said");
  await page.getByLabel(words.whose).selectOption({ label: "Rohan" });
  const kind = page.getByRole("group", { name: words.kind });
  await kind.getByRole("radio", { name: words.passport }).check();
  await page.getByLabel(words.lastFour).fill("A123");
  await page.locator('input[type="file"]').setInputFiles(await madeUpPassport(page));
  await page.getByRole("checkbox", { name: words.agrees }).check();
  await look("an ID, filled in");
  await press(page, words.sendId);
  await expect(page.getByText(words.gotIt)).toBeFocused();
  await expect(page.getByLabel(words.lastFour)).toHaveValue("");
  await look("an ID is sent");
  await page.goBack();
  await expect(page.getByText(words.onTheList)).toBeVisible();
}

/**
 * A whole reply on a wedding that asks for the journey, the room and an ID, with a question before it, and an ID and a
 * correction after it.
 */
export async function walkReply(walk: Walk): Promise<void> {
  const { page, language, look } = walk;
  const words = WALK_WORDS[language];
  await toMeals(walk);
  await toTravel(walk);
  await toCheck(walk);
  await page.getByRole("link", { name: words.ask }).click();
  await expect(page.getByLabel(words.message)).toBeVisible();
  await look("a question");
  await page.goBack();
  await press(page, words.send);
  await expect(page.getByText(words.onTheList)).toBeVisible();
  await look("the thank you");
  await sendId(walk);
  await page.getByRole("link", { name: words.correct }).click();
  await page.getByLabel(words.message).fill("Meera isn’t coming.");
  await press(page, words.sendMessage);
  await expect(heading(page, words.thanked)).toBeVisible();
  await look("the message is with the team");
}

/** The pages beside a reply: finding an invitation, not finding it, a link that stopped, and no link. */
export async function walkBeside(walk: Walk, stop: () => Promise<void>): Promise<void> {
  const { page, household, language, look } = walk;
  const words = WALK_WORDS[language];
  await opened(page, household.shared.url, language);
  await press(page, words.reply);
  await press(page, words.find);
  await look("who are you, nothing typed");
  await page.getByLabel(words.name).fill("Someone Else");
  await page.getByLabel(words.phone).fill(household.phone);
  await press(page, words.find);
  await expect(page.getByLabel(words.code)).toBeVisible();
  await look("the code");
  await press(page, words.open);
  await look("the code, nothing typed");
  await press(page, words.noCode);
  await expect(heading(page, words.held)).toBeVisible();
  await look("not found");

  await stop();
  // A link is read from the address as a page loads, so another page comes between.
  await page.goto(`${SITE_URL}/`);
  await page.goto(household.own.url);
  await expect(heading(page, words.gone)).toBeVisible();
  await look("a link that stopped");
  await press(page, words.newLink);
  await expect(page.getByLabel(words.name)).toBeVisible();
  await look("a new link");

  await page.evaluate(() => window.sessionStorage.removeItem("ampm.rsvp.link"));
  await page.goto(`${SITE_URL}/rsvp`);
  await expect(heading(page, words.noLink)).toBeVisible();
  await look("no link");
}
