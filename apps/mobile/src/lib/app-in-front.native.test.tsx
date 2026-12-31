import { focusManager, QueryClient, useQuery } from "@tanstack/react-query";
import { AppState } from "react-native";

import { Text } from "@ampm/ui";

import { renderWithApi } from "@/test/api";
import { act, screen } from "@/test/render";

import { hearAppInFront } from "./app-in-front.native";

/* Somebody puts the phone away and takes it out again (D-464). */

let proposal = "Sent";
function Proposal() {
  const { data } = useQuery({ queryKey: ["proposal"], queryFn: () => Promise.resolve(proposal) });
  return <Text>{data ?? "Loading"}</Text>;
}

describe("hearAppInFront", () => {
  it("shows on return what was changed on another device meanwhile", async () => {
    let tell: (state: string) => void = () => undefined;
    const remove = jest.fn();
    jest.spyOn(AppState, "addEventListener").mockImplementation((_type, listener) => {
      tell = listener as typeof tell;
      return { remove } as never;
    });
    hearAppInFront();
    const queryClient = new QueryClient({
      defaultOptions: { queries: { gcTime: Infinity, networkMode: "always" } },
    });
    await renderWithApi(<Proposal />, () => Promise.reject(new Error("not asked")), {
      queryClient,
    });
    expect(await screen.findByText("Sent")).toBeOnTheScreen();

    proposal = "Accepted";
    await act(async () => tell("inactive"));
    await act(async () => tell("active"));
    expect(screen.getByText("Sent")).toBeOnTheScreen();

    await act(async () => tell("background"));
    await act(async () => tell("active"));
    expect(await screen.findByText("Accepted")).toBeOnTheScreen();
    focusManager.setEventListener(() => undefined);
    expect(remove).toHaveBeenCalled();
  });
});
