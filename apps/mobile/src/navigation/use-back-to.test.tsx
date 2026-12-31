import { fireEvent, screen } from "expo-router/testing-library";
import { Text } from "react-native";

import NotificationPreferences from "@/app/account/notification-preferences";
import Notifications from "@/app/account/notifications";
import EnquiryPreview from "@/app/enquiries/[id]/preview";
import HotelPreview from "@/app/hotels-admin/[hotelId]/preview";
import HotelImport from "@/app/hotels-admin/import";
import HotelForm from "@/app/hotels-admin/requests/[requestId]";
import Hotel from "@/app/hotels/[id]";
import Compare from "@/app/hotels/compare";
import Place from "@/app/hotels/destinations/[id]";
import Lead from "@/app/leads/[id]";
import Account from "@/app/leads/accounts/[accountId]";
import Accounts from "@/app/leads/accounts/index";
import Funnel from "@/app/leads/funnel";
import ClientSavedHotels from "@/app/leads/saved-hotels";
import Subscription from "@/app/leads/subscriptions/[subscriptionId]";
import Chats from "@/app/portal/chat/index";
import NewChat from "@/app/portal/chat/new";
import Plan from "@/app/portal/plan";
import NewRequest from "@/app/portal/requests/new";
import Wedding from "@/app/portal/wedding/details";

import { renderPages } from "../test/router";

const ID = "018f0000-0000-7000-8000-0000000000f1";

/** The pages whose way back is a link in words over the title; everywhere else it is the arrow, "Back". */
const IN_WORDS: Readonly<Record<string, string>> = {
  "hotels/compare": "Saved hotels",
  "hotels/destinations/[id]": "All places",
};

/** The team's pages whose way back names the page it goes to (AEnquiry, ALead, AClient). */
const NAMED: Readonly<Record<string, string>> = {
  "enquiries/[id]/preview": "The request",
  "hotels-admin/[hotelId]/preview": "The hotel",
  "hotels-admin/requests/[requestId]": "Hotel forms",
  "leads/[id]": "Leads",
  "leads/accounts/[accountId]": "Clients",
  "leads/accounts/index": "Leads",
  "leads/saved-hotels": "Clients",
  "leads/subscriptions/[subscriptionId]": "Clients",
};

/** A page, its route, an address it opens at, and the page it belongs to. */
const PAGES = [
  ["account/notification-preferences", NotificationPreferences, "", "/account"],
  ["account/notifications", Notifications, "", "/account"],
  ["enquiries/[id]/preview", EnquiryPreview, "", `/enquiries/${ID}`],
  ["hotels-admin/[hotelId]/preview", HotelPreview, "", `/hotels-admin/${ID}/details`],
  ["hotels-admin/import", HotelImport, "", "/hotels-admin"],
  ["hotels-admin/requests/[requestId]", HotelForm, "", "/hotels-admin/requests"],
  ["hotels/[id]", Hotel, "", "/hotels"],
  ["hotels/compare", Compare, `?ids=${ID}`, "/hotels/saved"],
  ["hotels/destinations/[id]", Place, "", "/hotels/destinations"],
  ["leads/[id]", Lead, "", "/leads"],
  ["leads/accounts/[accountId]", Account, "", "/leads/accounts"],
  ["leads/accounts/index", Accounts, "", "/leads"],
  ["leads/funnel", Funnel, "", "/leads"],
  ["leads/saved-hotels", ClientSavedHotels, "", "/leads/accounts"],
  ["leads/subscriptions/[subscriptionId]", Subscription, "", "/leads/accounts"],
  ["portal/chat/index", Chats, "", "/portal"],
  ["portal/chat/new", NewChat, "", "/portal/chat"],
  ["portal/plan", Plan, "", "/account"],
  ["portal/requests/new", NewRequest, "", "/portal/requests"],
  ["portal/wedding/details", Wedding, "", "/portal/wedding"],
] as const;

describe("the way back of a page opened by its address", () => {
  it.each(PAGES)("%s goes to the page it belongs to", async (route, Page, query, home) => {
    const address = `/${route.replace(/\[\w+\]/, ID).replace(/\/index$/, "")}`;
    const app = await renderPages(
      { [route]: Page, "[...elsewhere]": () => <Text>Another page</Text> },
      { initialUrl: address + query },
    );
    expect(app.getPathname()).toBe(address);
    const words = IN_WORDS[route];
    await fireEvent.press(
      words
        ? screen.getByRole("link", { name: words })
        : screen.getByRole("button", { name: NAMED[route] ?? /^Back/ }),
    );
    expect(app.getPathname()).toBe(home);
  });
});
