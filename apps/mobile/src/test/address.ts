import { useSyncExternalStore } from "react";
import { act } from "@testing-library/react-native";

type Params = Readonly<Record<string, string | undefined>>;
type Address = string | { readonly pathname: string; readonly params?: Params };

const NONE: Params = {};
const address = { params: NONE, listeners: new Set<() => void>() };

const subscribe = (listener: () => void) => {
  address.listeners.add(listener);
  return () => address.listeners.delete(listener);
};

/** What a mocked `useLocalSearchParams` reads: the page is drawn again when the address changes. */
export const useAddressParams = (): Params => useSyncExternalStore(subscribe, () => address.params);

/**
 * What a mocked router does with an address, for a page that opens its parts by what the address says.
 *
 *   jest.mock("expo-router", () => {
 *     const { goTo, useAddressParams } = jest.requireActual<typeof Address>("../../test/address");
 *     return { useLocalSearchParams: useAddressParams, useRouter: () => ({ push: goTo, dismissTo: goTo }) };
 *   });
 */
export function goTo(to: Address): void {
  address.params = typeof to === "string" ? NONE : (to.params ?? NONE);
  address.listeners.forEach((listener) => listener());
}

/** Where a test starts, before anything is drawn or after it was. */
export async function startAt(params: Params = NONE): Promise<void> {
  await act(() => goTo({ pathname: "/", params }));
}
