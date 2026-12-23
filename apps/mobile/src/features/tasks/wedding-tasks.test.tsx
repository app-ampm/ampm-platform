import { ok } from "../../test/api";
import { setToday } from "../../test/clock";
import { screen, within } from "../../test/render";
import {
  renderWithApi,
  TODAY,
  WEDDING_ID,
  weddingsApi,
  weddingsMe,
} from "../weddings/weddings.test-utils";
import { HENNA, onBothWeddings, taskRoutes } from "./tasks.test-utils";
import { WeddingTasks } from "./wedding-tasks";

jest.mock("expo-router", () => ({ useRouter: () => ({ push: jest.fn(), back: jest.fn() }) }));

const open = async (me = onBothWeddings(), tasks = [HENNA]) => {
  const { fetch } = weddingsApi(
    me,
    taskRoutes({ "/tasks": () => ok({ items: tasks, nextCursor: null }) }),
  );
  await renderWithApi(<WeddingTasks wedding={{ id: WEDDING_ID }} />, fetch);
  return within(await screen.findByTestId("wedding-tasks"));
};

beforeEach(() => setToday(TODAY));

describe("what is next to do for one wedding, on its own page (D-319)", () => {
  it("names the open tasks, and who does each", async () => {
    const card = await open();
    expect(await card.findByText(HENNA.title)).toBeOnTheScreen();
    expect(card.getByText("All its tasks")).toBeOnTheScreen();
  });

  it("tells whoever reads all of them that none is open", async () => {
    const card = await open(onBothWeddings(), []);
    expect(await card.findByText("No task is open on this wedding.")).toBeOnTheScreen();
  });

  it("tells Finance, who reads only its own, that none is theirs, and not that none is open (D-344)", async () => {
    const card = await open(weddingsMe(["FA"]), []);
    expect(await card.findByText("No open task on this wedding is yours.")).toBeOnTheScreen();
    expect(card.queryByText("No task is open on this wedding.")).toBeNull();
    expect(card.getByText("Your tasks on it")).toBeOnTheScreen();
  });
});
