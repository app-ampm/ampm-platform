import { setAccessToken } from "@/lib/session";

import { renderWithApi } from "../../test/api";
import { screen } from "../../test/render";
import { jsonResponse, ME_SUBSCRIBER, portalApi } from "../portal/portal.fixtures";
import { BudgetTitle } from "./budget-title";
import { BUDGET } from "./family-budget.fixtures";
import { PAYMENTS } from "./family-payment.fixtures";
import { onWedding, OWN_WEDDING } from "./own-weddings.fixtures";

/* Over the family's budget (ABudget): what it all comes to. */

const AT = `/projects/weddings/${OWN_WEDDING.id}`;

describe("the budget's title", () => {
  it("is the whole amount, with how much of it is paid", async () => {
    setAccessToken("signed-in-token");
    const api = portalApi(onWedding(ME_SUBSCRIBER), {
      [`GET ${AT}/budget`]: () => jsonResponse({ data: BUDGET }),
      [`GET ${AT}/payments`]: () => jsonResponse({ data: PAYMENTS }),
    });
    await renderWithApi(<BudgetTitle wedding={OWN_WEDDING} />, api);
    expect(screen.getByRole("header", { name: "Budget" })).toBeOnTheScreen();
    expect(await screen.findByRole("header", { name: "₹42,40,000" })).toBeOnTheScreen();
    expect(screen.getByText("Your whole budget. ₹8,50,000 is paid.")).toBeOnTheScreen();
  });
});
