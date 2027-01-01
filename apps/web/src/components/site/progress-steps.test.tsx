import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { ProgressSteps } from "./progress-steps";

describe("the way through a form as one line", () => {
  it("is gold as far as they are, and says the step to a screen reader", () => {
    const html = renderToStaticMarkup(
      <ProgressSteps look="line" steps={8} done={2} label="Step 2 of 8" />,
    );
    expect(html).toContain('role="img" aria-label="Step 2 of 8"');
    expect(html).toContain("width:25%");
    expect(html.match(/bg-brand/g)).toHaveLength(1);
  });
});
