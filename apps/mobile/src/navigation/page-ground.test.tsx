import { Text } from "react-native";

import { ME_QUERY_KEY } from "@ampm/api-client";
import type { MeResponse } from "@ampm/core";

import { keepLastGround, readLastGround } from "@/lib/last-ground.web";
import { setAccessToken } from "@/lib/session";

import { createTestQueryClient, pendingFetch, renderWithApi } from "../test/api";
import { screen } from "../test/render";
import { ADMIN, CLIENT, DEMO, FAMILY } from "./app-chrome.fixtures";
import { useGroundAt, useKeepGround } from "./page-ground";
import { RECORDED_ROLES } from "./staff-menu-record.fixtures";
import { withTeamLook } from "./team-look.fixtures";

// The device's note is a browser's here; the phone's own is below it in the same words (last-ground.native.ts).
jest.mock("@/lib/last-ground", () => jest.requireActual("@/lib/last-ground.web"));
const mockStore = new Map<string, string>();

function Probe({ path }: { readonly path: string }) {
  useKeepGround();
  return <Text>{`on ${useGroundAt()(path)}`}</Text>;
}

async function groundOf(path: string, me?: MeResponse) {
  const queryClient = createTestQueryClient({ staleTime: Infinity });
  if (me) queryClient.setQueryData(ME_QUERY_KEY, me);
  await renderWithApi(<Probe path={path} />, pendingFetch, { queryClient });
  const { children } = screen.getByText(/^on /).props as { readonly children: string };
  await screen.unmount();
  return children.replace("on ", "");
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
  setAccessToken("signed-in-token");
});
afterEach(() => setAccessToken(null));

const TEAMS_PAGES = ["/home", "/inbox", "/hotels-admin/[hotelId]", "/account", "/admin/roles"];

describe("the ground of a page", () => {
  it.each(RECORDED_ROLES)("is day on the team's pages for $who", async (role) => {
    for (const path of TEAMS_PAGES) expect(await groundOf(path, withTeamLook(role))).toBe("day");
  });

  it("is night for the team while the switch is off", async () => {
    for (const path of TEAMS_PAGES) expect(await groundOf(path, ADMIN)).toBe("night");
  });

  it.each([
    ["a client", CLIENT],
    ["a family", FAMILY],
    ["a demo visitor", DEMO],
  ])("is night for %s, on the account pages too", async (_, me) => {
    for (const path of ["/portal", "/hotels", "/account", "/account/notifications"])
      expect(await groundOf(path, me)).toBe("night");
  });

  it("is night on what a client sees, shown to the team as the client has it", async () => {
    const team = withTeamLook({ roles: ["SA"] });
    for (const path of ["/hotels-admin/1/preview", "/enquiries/[id]/preview", "/vendors/1/preview"])
      expect(await groundOf(path, team)).toBe("night");
  });

  it("is night without a session, and on the pages before one", async () => {
    setAccessToken(null);
    keepLastGround("day");
    expect(await groundOf("/home", withTeamLook({ roles: ["SA"] }))).toBe("night");
    expect(await groundOf("/sign-in")).toBe("night");
  });
});

describe("the first moment of a visit, before AMPM says who it is", () => {
  it("has the ground of last time on the team's pages and the account's", async () => {
    keepLastGround("day");
    expect(await groundOf("/home")).toBe("day");
    expect(await groundOf("/account")).toBe("day");
    expect(await groundOf("/portal")).toBe("night");
    expect(await groundOf("/hotels-admin/1/preview")).toBe("night");
  });

  it("is night for whoever had night", async () => {
    expect(await groundOf("/home")).toBe("night");
  });

  it("is noted once AMPM has answered, and forgotten for the next person", async () => {
    await groundOf("/home", withTeamLook({ roles: ["SM"] }));
    expect(readLastGround()).toBe("day");
    await groundOf("/home");
    expect(readLastGround()).toBe("day");
    await groundOf("/portal", CLIENT);
    expect(readLastGround()).toBe("night");
    keepLastGround("day");
    setAccessToken(null);
    await groundOf("/sign-in");
    expect(readLastGround()).toBe("night");
  });

  it("waits for the answer where the browser keeps nothing", async () => {
    Object.defineProperty(globalThis, "localStorage", { configurable: true, value: undefined });
    keepLastGround("day");
    expect(readLastGround()).toBe("night");
    expect(await groundOf("/home", withTeamLook({ roles: ["SM"] }))).toBe("day");
  });
});
