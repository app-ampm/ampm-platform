import { onlineManager, type QueryClient } from "@tanstack/react-query";
import { TextInput } from "react-native";

import { createQueryClient, ME_QUERY_KEY, useMe } from "@ampm/api-client";
import { QueryErrorState, Text } from "@ampm/ui";

import { appUpdate } from "@/lib/app-update/app-update";
import { setAccessToken } from "@/lib/session";

import { ME_SUBSCRIBER } from "../features/portal/portal.fixtures";
import { failure, offlineFetch, ok, renderWithApi, routedFetch, type FetchFn } from "../test/api";
import { act, fireEvent, screen, waitFor } from "../test/render";
import { OfflineFrame } from "./offline-frame";
import { withTeamLook } from "./team-look.fixtures";

let mockPathname = "/portal";
jest.mock("expo-router", () => ({
  usePathname: () => mockPathname,
  useRouter: () => ({ push: jest.fn() }),
}));

/** A page as every screen reads its data: loading, what went wrong, or what it holds. */
function Page() {
  const me = useMe();
  if (me.isPending) return <Text>Loading</Text>;
  if (me.isError) {
    return <QueryErrorState error={me.error} onRetry={() => void me.refetch()} />;
  }
  return (
    <>
      <Text>{me.data.principal.name}</Text>
      <TextInput testID="note" />
    </>
  );
}

const answering = routedFetch({ "/me": () => ok(ME_SUBSCRIBER) });
const setOnline = (isOnline: boolean) => act(() => onlineManager.setOnline(isOnline));

/** The app's own query client, whose rules these tests are about, keeping no timer past its test. */
function appQueryClient(): QueryClient {
  const client = createQueryClient();
  const { queries } = client.getDefaultOptions();
  client.setDefaultOptions({
    ...client.getDefaultOptions(),
    queries: { ...queries, gcTime: Infinity },
  });
  return client;
}

let queryClient = appQueryClient();

/** The page, on answers that can change: an outage, and its end. */
async function open(first: FetchFn) {
  const wire = { fetch: first };
  await renderWithApi(
    <OfflineFrame>
      <Page />
    </OfflineFrame>,
    (input, init) => wire.fetch(input, init),
    { queryClient },
  );
  return wire;
}

describe("OfflineFrame", () => {
  beforeEach(() => {
    mockPathname = "/portal";
    queryClient = appQueryClient();
  });
  afterEach(() => setOnline(true));

  it("says there is no signal above the page, which keeps what it shows and what was typed", async () => {
    const wire = await open(answering);
    await fireEvent.changeText(await screen.findByTestId("note"), "Ask about the lawn");
    expect(screen.queryByTestId("offline-strip")).toBeNull();
    wire.fetch = offlineFetch;
    await setOnline(false);
    expect(screen.getByTestId("offline-strip")).toHaveTextContent(
      "No signal. What’s open stays open.",
    );
    await act(() => queryClient.invalidateQueries());
    expect(screen.getByText(ME_SUBSCRIBER.principal.name)).toBeOnTheScreen();
    expect(screen.getByTestId("note")).toHaveDisplayValue("Ask about the lawn");
    await setOnline(true);
    expect(screen.queryByTestId("offline-strip")).toBeNull();
    expect(screen.getByTestId("note")).toHaveDisplayValue("Ask about the lawn");
  });

  it("stands on the night up to the top of a phone, where the clock and the battery are light", async () => {
    await open(answering);
    await setOnline(false);
    expect(screen.getByTestId("offline-strip").props.className).toContain("bg-surface");
  });

  // Their menu is paper, as the pill is: with no night below it the two ran together.
  it.each([
    { path: "/home", below: ["py-2"] },
    { path: "/portal", below: ["pt-2", "md:pt-0"] },
  ])("keeps night round the pill over the team's light pages: $path", async ({ path, below }) => {
    mockPathname = path;
    setAccessToken("signed-in-token");
    queryClient.setQueryData(ME_QUERY_KEY, withTeamLook({ roles: ["SA"] }));
    await open(offlineFetch);
    await setOnline(false);
    const pill = screen.getByTestId("offline-strip").children.at(-1);
    if (!pill || typeof pill === "string") throw new Error("The strip holds no pill.");
    expect(String(pill.props.className).split(" ")).toEqual(expect.arrayContaining(below));
    setAccessToken(null);
  });

  it("puts words where a page has nothing to show, and opens it once there is a signal", async () => {
    await setOnline(false);
    const wire = await open(offlineFetch);
    expect(await screen.findByText("This opens as soon as you're back online.")).toBeOnTheScreen();
    expect(screen.queryByText("Loading")).toBeNull();
    wire.fetch = answering;
    await setOnline(true);
    expect(await screen.findByText(ME_SUBSCRIBER.principal.name)).toBeOnTheScreen();
  });

  it("finds out by itself on a phone, which no system tells", async () => {
    const wire = await open(offlineFetch);
    expect(await screen.findByTestId("offline-strip", {}, { timeout: 2_000 })).toBeOnTheScreen();
    wire.fetch = answering;
    await waitFor(() => expect(screen.getByText(ME_SUBSCRIBER.principal.name)).toBeOnTheScreen(), {
      timeout: 6_500,
    });
    expect(screen.queryByTestId("offline-strip")).toBeNull();
  }, 10_000);

  it("says there is no signal, with another try, when the server never answers (D-463)", async () => {
    jest.useFakeTimers();
    try {
      const never: FetchFn = (_input, init) =>
        new Promise((_resolve, reject) => {
          init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        });
      await open(never);
      expect(screen.getByText("Loading")).toBeOnTheScreen();
      await act(() => jest.advanceTimersByTimeAsync(20_000));
      expect(screen.getByText("No signal")).toBeOnTheScreen();
      expect(screen.getByRole("button", { name: "Try again" })).toBeOnTheScreen();
    } finally {
      jest.useRealTimers();
    }
  });

  it("says that part of a page didn't load where the page doesn't, and reads it again (D-464)", async () => {
    function Picker() {
      const me = useMe();
      return <Text>{me.data ? me.data.principal.name : "Nobody to choose"}</Text>;
    }
    const failing = routedFetch({ "/me": () => failure("internal", 500) });
    const wire = { fetch: failing };
    await renderWithApi(
      <OfflineFrame>
        <Picker />
      </OfflineFrame>,
      (input, init) => wire.fetch(input, init),
      { queryClient },
    );
    const again = { name: "Try again" };
    const line = "Some of this page didn’t load.";
    expect(await screen.findByText(line, {}, { timeout: 6_000 })).toBeOnTheScreen();
    wire.fetch = answering;
    await fireEvent.press(screen.getByRole("button", again));
    expect(await screen.findByText(ME_SUBSCRIBER.principal.name)).toBeOnTheScreen();
    expect(screen.queryByText(line)).toBeNull();
  }, 10_000);

  it("says that there is a newer AMPM once an answer can't be read, and gets it (D-462)", async () => {
    const start = jest.spyOn(appUpdate, "start").mockImplementation(() => undefined);
    await open(answering);
    expect(await screen.findByText(ME_SUBSCRIBER.principal.name)).toBeOnTheScreen();
    expect(screen.queryByText("There’s a newer AMPM.")).toBeNull();

    await act(() => appUpdate.isNeeded(null));
    expect(screen.getByText("There’s a newer AMPM.")).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole("button", { name: "Update AMPM" }));
    expect(start).toHaveBeenCalledTimes(1);
  });
});
