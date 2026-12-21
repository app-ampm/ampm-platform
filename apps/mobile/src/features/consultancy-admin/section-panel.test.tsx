import { Text, uiCopy } from "@ampm/ui";
import { useQuery } from "@tanstack/react-query";

import { failure, renderWithApi } from "../../test/api";
import { fireEvent, screen, waitFor } from "../../test/render";
import { SectionPanel } from "./section-panel";

interface ProbeProps {
  readonly read: () => Promise<readonly string[]>;
  readonly canCreate?: boolean;
}

/** The panel over a list this file answers. */
function Probe({ read, canCreate = true }: ProbeProps) {
  const query = useQuery({ queryKey: ["probe"], queryFn: read, retry: false });
  return (
    <SectionPanel
      title="Site visits"
      query={query}
      createLabel="New site visit"
      canCreate={canCreate}
      loadingTestID="probe-loading"
      createForm={(done) => <Text onPress={done}>Put the form away</Text>}
    >
      {(items) => <Text>{items.join(", ")}</Text>}
    </SectionPanel>
  );
}

const renderProbe = (read: ProbeProps["read"]) =>
  renderWithApi(<Probe read={read} />, () => Promise.resolve(failure("not_found", 404)));

describe("SectionPanel", () => {
  it("keeps its title while the records load", async () => {
    await renderProbe(() => new Promise(() => {}));
    expect(screen.getByTestId("probe-loading")).toBeOnTheScreen();
    expect(screen.getByText("Site visits")).toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: "New site visit" })).toBeNull();
  });

  it("swaps the button for the form, the records still there, and back when it is done", async () => {
    await renderProbe(() => Promise.resolve(["20 Nov"]));
    await fireEvent.press(await screen.findByRole("button", { name: "New site visit" }));
    expect(screen.queryByRole("button", { name: "New site visit" })).toBeNull();
    expect(screen.getByText("20 Nov")).toBeOnTheScreen();
    await fireEvent.press(screen.getByText("Put the form away"));
    expect(screen.queryByText("Put the form away")).toBeNull();
    expect(screen.getByRole("button", { name: "New site visit" })).toBeOnTheScreen();
  });

  it("offers no button to a reader who may not add one", async () => {
    await renderWithApi(<Probe read={() => Promise.resolve(["20 Nov"])} canCreate={false} />, () =>
      Promise.resolve(failure("not_found", 404)),
    );
    expect(await screen.findByText("20 Nov")).toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: "New site visit" })).toBeNull();
  });

  it("says when the records could not load, and tries again", async () => {
    let isUp = false;
    await renderProbe(() => (isUp ? Promise.resolve(["20 Nov"]) : Promise.reject(new Error("x"))));
    const retry = await screen.findByRole("button", { name: uiCopy.retry });
    isUp = true;
    await fireEvent.press(retry);
    await waitFor(() => expect(screen.getByText("20 Nov")).toBeOnTheScreen());
  });
});
