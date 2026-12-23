import { renderHook } from "../../test/render";
import { useAtOpening } from "./use-at-opening";

/* What a sheet was opened on, while the page under it reads itself again. */

type Props = { readonly isOpen: boolean; readonly value: string };
const hook = async (initialProps: Props) =>
  renderHook(({ isOpen, value }: Props) => useAtOpening(isOpen, value), { initialProps });

describe("useAtOpening", () => {
  it("keeps what was there when the sheet opened, whatever is read after", async () => {
    const { result, rerender } = await hook({ isOpen: false, value: "first" });
    await rerender({ isOpen: true, value: "second" });
    expect(result.current).toBe("second");
    await rerender({ isOpen: true, value: "third" });
    expect(result.current).toBe("second");
  });

  it("keeps it while the sheet closes, and takes the newest when it opens again", async () => {
    const { result, rerender } = await hook({ isOpen: true, value: "first" });
    await rerender({ isOpen: false, value: "second" });
    expect(result.current).toBe("first");
    await rerender({ isOpen: true, value: "third" });
    expect(result.current).toBe("third");
  });
});
