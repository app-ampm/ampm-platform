import { Text } from "react-native";

import { keepLastGround, readLastGround } from "@/lib/last-ground.web";

import { render, screen } from "../test/render";
import { useGroundAt, useKeepGround } from "./page-ground";

jest.mock("@/lib/last-ground", () => jest.requireActual("@/lib/last-ground.web"));
const mockStore = new Map<string, string>();

function Probe({ path }: { readonly path: string }) {
  useKeepGround();
  return <Text>{`on ${useGroundAt()(path)}`}</Text>;
}

beforeEach(() => {
  mockStore.clear();
  Object.defineProperty(globalThis, "localStorage", {
    configurable: true,
    value: {
      getItem: (key: string) => mockStore.get(key) ?? null,
      setItem: (key: string, value: string) => mockStore.set(key, value),
      removeItem: (key: string) => mockStore.delete(key),
    },
  });
});

describe("the ground of a page", () => {
  it.each(["/home", "/inbox", "/hotels-admin/[hotelId]", "/account", "/portal", "/sign-in"])(
    "is obsidian at %s",
    async (path) => {
      await render(<Probe path={path} />);
      expect(screen.getByText("on night")).toBeOnTheScreen();
    },
  );

  it("forgets the light ground a device noted before Dusk", async () => {
    keepLastGround("day");
    await render(<Probe path="/home" />);
    expect(readLastGround()).toBe("night");
  });
});
