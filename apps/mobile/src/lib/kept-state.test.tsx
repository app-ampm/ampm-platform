import { View } from "react-native";

import { Checkbox, Input } from "@ampm/ui";

import { fireEvent, renderWithProviders, screen } from "../test/render";
import { KeepState, useKeptFlag, useKeptText } from "./kept-state";

function Answer() {
  const [text, setText] = useKeptText("comment", "Hello");
  const [isAgreed, setIsAgreed] = useKeptFlag("agreed");
  return (
    <>
      <Input label="Comment" value={text} onChangeText={setText} />
      <Checkbox label="I agree" checked={isAgreed} onCheckedChange={setIsAgreed} />
    </>
  );
}

/** The same part, in another place on a wide page: React builds it again. */
function Page({ isWide }: { readonly isWide: boolean }) {
  return isWide ? (
    <View>
      <Answer />
    </View>
  ) : (
    <Answer />
  );
}

async function answerIt() {
  await fireEvent.changeText(screen.getByLabelText("Comment"), "Is the lawn free?");
  await fireEvent.press(screen.getByRole("checkbox", { name: "I agree" }));
}

describe("kept state", () => {
  it("keeps what was typed and ticked when the page is laid out again", async () => {
    const page = (isWide: boolean) => (
      <KeepState>
        <Page isWide={isWide} />
      </KeepState>
    );
    const { rerender } = await renderWithProviders(page(false));
    expect(screen.getByLabelText("Comment")).toHaveDisplayValue("Hello");
    await answerIt();
    await rerender(page(true));
    expect(screen.getByLabelText("Comment")).toHaveDisplayValue("Is the lawn free?");
    expect(screen.getByRole("checkbox", { name: "I agree" })).toBeChecked();
  });

  it("is plain state on a page that does not keep it", async () => {
    await renderWithProviders(<Answer />);
    await answerIt();
    expect(screen.getByLabelText("Comment")).toHaveDisplayValue("Is the lawn free?");
    expect(screen.getByRole("checkbox", { name: "I agree" })).toBeChecked();
  });
});
