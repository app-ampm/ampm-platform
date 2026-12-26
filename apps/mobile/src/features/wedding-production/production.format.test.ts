import { THE_WEEK_BEFORE } from "../wedding-readiness/readiness.test-utils";
import {
  actFacts,
  actLook,
  actWhen,
  functionStanding,
  isLateThing,
  productionWords,
  thingFacts,
  thingName,
} from "./production.format";
import {
  actFixture,
  DHOL,
  DJ,
  GENERATOR,
  MICS,
  productionFixture,
  productionOf,
  thingFixture,
} from "./production.test-utils";

const NOW = new Date(THE_WEEK_BEFORE);
const DAY = "2027-02-13";

describe("the words of who performs (D-405)", () => {
  it("say when and who, with the day only where it is not the function's", () => {
    expect(actFacts(DJ, DAY, NOW)).toBe("21:00 to 00:30. DJ Ravi, through Gold Sound");
    expect(actFacts(DHOL, DAY, NOW)).toBe("Nobody yet");
    expect(actWhen({ ...DJ, endsAt: null }, DAY, NOW)).toBe("From 21:00");
    expect(actWhen(DJ, "2027-02-14", NOW)).toBe("13 Feb, 21:00 to 00:30");
    expect(actFacts({ ...DHOL, vendor: DJ.vendor }, DAY, NOW)).toBe("Gold Sound");
  });

  it("tell an act nobody is found for from one that is being asked", () => {
    expect(actLook(DHOL).label).toBe("No one yet");
    expect(actLook({ ...DHOL, artistName: "Balle Dhol" }).label).toBe("Asked");
    expect(actLook(DJ).label).toBe("Booked");
  });
});

describe("the words of what a stage needs (D-405)", () => {
  it("say how many, by when, whose and from whom", () => {
    expect(thingName(MICS)).toBe("4 × Cordless microphones");
    expect(thingName(GENERATOR)).toBe("Generator");
    expect(thingFacts(MICS, NOW)).toBe("Sound, by 13 Feb, 16:00. Priya Manager, from Gold Sound");
    expect(thingFacts(GENERATOR, NOW)).toBe("Power");
  });

  it("call one late that should work by now, and not one that is tested or down again", () => {
    const evening = new Date("2027-02-13T12:00:00.000Z");
    expect(isLateThing(MICS, NOW)).toBe(false);
    expect(isLateThing(MICS, evening)).toBe(true);
    expect(thingFacts(MICS, evening)).toContain("was due 13 Feb, 16:00");
    expect(isLateThing({ ...MICS, status: "tested" }, evening)).toBe(false);
    expect(isLateThing({ ...MICS, status: "struck" }, evening)).toBe(false);
  });
});

describe("the words over them", () => {
  it("count what is booked and what is tested, of what still counts", () => {
    expect(functionStanding(productionOf())).toBe("1 of 2 acts booked. 1 of 2 things tested.");
    const artists = [DJ, actFixture({ id: "x", status: "cancelled" })];
    const items = [thingFixture({ status: "struck" })];
    expect(functionStanding(productionOf({ artists, items }))).toBe("1 of 1 act booked.");
    expect(functionStanding(productionOf({ artists: [], items: [] }))).toBe("");
  });

  it("say how many acts still have nobody", () => {
    expect(productionWords(productionFixture().functions)).toBe("1 act still has nobody.");
    expect(productionWords([productionOf({ artists: [DJ] })])).toBe(
      "1 act, each with somebody on it.",
    );
    expect(productionWords([productionOf({ artists: [] })])).toBe(
      "Who performs, what they need, and when they can test it.",
    );
  });
});
