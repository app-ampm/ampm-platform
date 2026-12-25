import type * as screens from "./client-screens";

export type ClientSection = "home" | "hotels" | "talks" | "wedding";

/** Which of the clients’ files a browser finds a screen in. A new screen has its line here, or the types say so. */
export const CLIENT_SECTIONS: { readonly [Name in keyof typeof screens]: ClientSection } = {
  RequestsListScreen: "home",
  PlanScreen: "home",
  PortalScreen: "home",
  CompareScreen: "hotels",
  DestinationScreen: "hotels",
  HotelDestinationsScreen: "hotels",
  HotelDetailScreen: "hotels",
  HotelsScreen: "hotels",
  SavedHotelsScreen: "hotels",
  ChatListScreen: "talks",
  ChatThreadScreen: "talks",
  NewConversationScreen: "talks",
  AssistanceRequestFromAddress: "talks",
  ProposalAcceptScreen: "talks",
  ProposalScreen: "talks",
  RequestDetailScreen: "talks",
  ApprovalsTab: "wedding",
  NewRequestPage: "wedding",
  RequestPage: "wedding",
  RequestsPage: "wedding",
  WeddingBudgetLineScreen: "wedding",
  WeddingDesignScreen: "wedding",
  WeddingDetailsScreen: "wedding",
  WeddingFunctionScreen: "wedding",
  WeddingInvitationScreen: "wedding",
  WeddingMenuScreen: "wedding",
  WeddingPaymentScreen: "wedding",
  WeddingScreen: "wedding",
  WeddingVendorChoiceScreen: "wedding",
  WeddingVendorScreen: "wedding",
};
