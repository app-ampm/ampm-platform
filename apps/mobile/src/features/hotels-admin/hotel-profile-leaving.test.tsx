import { useLocalSearchParams, useRouter, type Href } from "expo-router";
import { fireEvent, screen } from "expo-router/testing-library";
import { Pressable, Text } from "react-native";

import { renderPages } from "../../test/router";
import { staffMeFixture } from "../accounts/accounts.test-utils";
import { profileEditorFetch } from "./hotel-profile.test-utils";
import { HotelProfileScreen } from "./hotel-profile-screen";
import { DESTINATION_ID, HOTEL_ID } from "./hotels-admin.test-utils";

const HOTEL_PAGE = `/hotels-admin/${HOTEL_ID}/details`;
const EDIT_PAGE = `/hotels-admin/${HOTEL_ID}/edit`;

/** A page with one way on and one way back, as the pages around the form have. */
function Around({ words, to }: { readonly words: string; readonly to: string }) {
  const router = useRouter();
  return (
    <>
      <Pressable onPress={() => router.push(to as Href)}>
        <Text>{words}</Text>
      </Pressable>
      <Pressable onPress={() => router.back()}>
        <Text>Go back</Text>
      </Pressable>
    </>
  );
}

const PAGES = {
  "hotels-admin/index": () => <Around words="Add hotel" to="/hotels-admin/new" />,
  "hotels-admin/new": () => <HotelProfileScreen />,
  "hotels-admin/destinations": () => <Around words="Places" to="/hotels-admin" />,
  "hotels-admin/[hotelId]/details": () => <Around words="Edit" to={EDIT_PAGE} />,
  "hotels-admin/[hotelId]/edit": function Edit() {
    const { hotelId } = useLocalSearchParams<{ hotelId: string }>();
    return <HotelProfileScreen hotelId={hotelId} />;
  },
};

const open = (initialUrl: string) =>
  renderPages(PAGES, {
    initialUrl,
    fetchImpl: profileEditorFetch({}, { me: staffMeFixture(["HT"]) }),
  });
const press = (words: string) => fireEvent.press(screen.getByText(words));
const type = async (testID: string, words: string) =>
  fireEvent.changeText(await screen.findByTestId(testID), words);

describe("HotelProfileScreen: what follows it", () => {
  it("goes on from a new hotel to its page, which goes back to the hotels", async () => {
    const app = await open("/hotels-admin");
    await press("Add hotel");
    await type("hotel-name", "Cliff House");
    await fireEvent.press(await screen.findByTestId("hotel-destination"));
    await fireEvent.press(await screen.findByTestId(`hotel-destination-option-${DESTINATION_ID}`));
    await fireEvent.press(screen.getByTestId("hotel-profile-submit"));
    expect(await screen.findByText("Hotel added")).toBeOnTheScreen();
    expect(app.getPathname()).toBe(HOTEL_PAGE);
    await press("Go back");
    expect(app.getPathname()).toBe("/hotels-admin");
  });

  it("goes back to the hotel once its changes are saved", async () => {
    const app = await open(HOTEL_PAGE);
    await press("Edit");
    await type("hotel-rooms", "150");
    await fireEvent.press(screen.getByTestId("hotel-profile-submit"));
    expect(await screen.findByText("Hotel saved")).toBeOnTheScreen();
    expect(app.getPathname()).toBe(HOTEL_PAGE);
    expect(screen.queryByText("Leave without saving?")).toBeNull();
  });

  it("asks before what is typed is lost, and leaves it as it was", async () => {
    const app = await open(HOTEL_PAGE);
    await press("Edit");
    await type("hotel-brand", "Example Collection");
    await fireEvent.press(screen.getByLabelText("Back to the hotel"));
    expect(screen.getByText("Leave without saving?")).toBeOnTheScreen();
    await press("Stay here");
    expect(app.getPathname()).toBe(EDIT_PAGE);
    expect(screen.getByTestId("hotel-brand")).toHaveDisplayValue("Example Collection");
    await fireEvent.press(screen.getByLabelText("Back to the hotel"));
    await press("Leave it");
    expect(app.getPathname()).toBe(HOTEL_PAGE);
  });

  it("leaves at once while nothing has changed", async () => {
    const app = await open(HOTEL_PAGE);
    await press("Edit");
    await screen.findByTestId("hotel-brand");
    await fireEvent.press(screen.getByLabelText("Back to the hotel"));
    expect(app.getPathname()).toBe(HOTEL_PAGE);
  });
});
