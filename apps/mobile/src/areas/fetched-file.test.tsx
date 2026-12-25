import { Text } from "react-native";

import { act, render, screen } from "../test/render";
import { fetchedFile, useFetchedFile, type FetchedFile } from "./fetched-file";

/* What a browser fetches with a side's pages and is not drawn itself, such as what a menu holds (D-351). */

const MENU = { placesFor: (name: string) => `${name} has eight places` };

function Places({
  file,
  isWanted,
}: {
  readonly file: FetchedFile<typeof MENU>;
  readonly isWanted: boolean;
}) {
  const menu = useFetchedFile(file, isWanted);
  return <Text>{menu ? menu.placesFor("Asha") : "Nothing yet"}</Text>;
}

/** A file that arrives, or doesn't, when the test says so. */
function fileOnItsWay() {
  let arrive = (_menu: typeof MENU): void => undefined;
  let fail = (_error: Error): void => undefined;
  const load = jest.fn(
    () =>
      new Promise<typeof MENU>((resolve, reject) => {
        arrive = resolve;
        fail = reject;
      }),
  );
  return {
    load,
    file: fetchedFile(load),
    arrive: () => act(async () => arrive(MENU)),
    fail: () => act(async () => fail(new Error("Loading module base failed"))),
  };
}

describe("a file of the app that is fetched when it is needed", () => {
  it("is never asked for by somebody who does not need it", async () => {
    const { file, load } = fileOnItsWay();
    await render(<Places file={file} isWanted={false} />);
    expect(screen.getByText("Nothing yet")).toBeOnTheScreen();
    expect(load).not.toHaveBeenCalled();
  });

  it("is asked for once, and used in every place that waits for it", async () => {
    const { file, load, arrive } = fileOnItsWay();
    await render(
      <>
        <Places file={file} isWanted />
        <Places file={file} isWanted />
      </>,
    );
    expect(screen.getAllByText("Nothing yet")).toHaveLength(2);
    await arrive();
    expect(screen.getAllByText("Asha has eight places")).toHaveLength(2);
    expect(load).toHaveBeenCalledTimes(1);
  });

  it("is nothing where it could not be fetched", async () => {
    const { file, fail } = fileOnItsWay();
    await render(<Places file={file} isWanted />);
    await fail();
    expect(screen.getByText("Nothing yet")).toBeOnTheScreen();
  });
});
