import { act, pressKey, renderOnWeb } from "../../test/web";
import { Calendar } from "./calendar";

const NOW = new Date("2026-12-21T06:30:00.000Z");
const onSelect = jest.fn();

const dayAt = (name: string): HTMLElement => {
  const day = document.querySelector<HTMLElement>(`[aria-label^="${name}"]`);
  if (!day) throw new Error(`no ${name}`);
  return day;
};
const here = () => document.activeElement?.getAttribute("aria-label");

/** Presses a key on the day that has the focus, and answers the day that has it then. */
async function press(key: string) {
  await pressKey(document.activeElement as HTMLElement, key);
  return here();
}

/** The days the Tab key stops at. */
const stops = (container: HTMLElement) =>
  [...container.querySelectorAll<HTMLElement>("[aria-pressed]")]
    .filter((day) => day.tabIndex === 0)
    .map((day) => day.getAttribute("aria-label"));

describe("Calendar with a keyboard", () => {
  it("stops the Tab key at one day: the chosen one, else today", async () => {
    const { container } = await renderOnWeb(<Calendar value="" onSelect={onSelect} now={NOW} />);
    expect(stops(container)).toEqual(["Monday 21 December 2026, today"]);
    const { container: other } = await renderOnWeb(
      <Calendar value="2027-02-14" onSelect={onSelect} now={NOW} />,
    );
    expect(stops(other)).toEqual(["Sunday 14 February 2027"]);
  });

  it("goes a day with left and right, and a week with up and down", async () => {
    await renderOnWeb(<Calendar value="" onSelect={onSelect} now={NOW} />);
    await act(async () => dayAt("Monday 21 December").focus());
    expect(await press("ArrowRight")).toBe("Tuesday 22 December 2026");
    expect(await press("ArrowUp")).toBe("Tuesday 15 December 2026");
    expect(await press("ArrowLeft")).toBe("Monday 14 December 2026");
    expect(await press("ArrowDown")).toBe("Monday 21 December 2026, today");
  });

  it("goes over into the month beside it, and back", async () => {
    const { container } = await renderOnWeb(
      <Calendar value="2026-12-31" onSelect={onSelect} now={NOW} />,
    );
    await act(async () => dayAt("Thursday 31 December").focus());
    expect(await press("ArrowRight")).toBe("Friday 1 January 2027");
    expect(stops(container)).toEqual(["Friday 1 January 2027"]);
    expect(await press("ArrowLeft")).toBe("Thursday 31 December 2026");
  });

  it("stays among the days that can be chosen", async () => {
    await renderOnWeb(
      <Calendar
        value="2026-12-21"
        earliest="2026-12-20"
        latest="2026-12-24"
        onSelect={onSelect}
        now={NOW}
      />,
    );
    await act(async () => dayAt("Monday 21 December").focus());
    expect(await press("ArrowUp")).toBe("Monday 21 December 2026, today");
    expect(await press("End")).toBe("Thursday 24 December 2026");
    expect(await press("ArrowRight")).toBe("Thursday 24 December 2026");
    expect(await press("Home")).toBe("Sunday 20 December 2026");
  });
});
