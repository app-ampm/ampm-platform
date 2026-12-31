import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";

import { TopicPills } from "./topic-pills";

it("is a named group of toggles with the chosen one pressed", () => {
  const html = renderToStaticMarkup(
    <TopicPills
      label="Filter destinations by region"
      options={[
        { value: "all", label: "All" },
        { value: "South", label: "South" },
      ]}
      value="South"
      onChange={() => undefined}
    />,
  );
  expect(html).toContain('role="group" aria-label="Filter destinations by region"');
  expect(html).toMatch(/aria-pressed="true"[^>]*><span[^>]*>South<\/span>/);
  expect(html).toMatch(/aria-pressed="false"[^>]*><span[^>]*>All<\/span>/);
});
