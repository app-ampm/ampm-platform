import type {
  ClientFunction,
  ClientFunctionDetail,
  ClientWeddingDetail,
  ClientWeddingView,
  MeResponse,
} from "@ampm/core";

/* Test fixtures for a wedding as its own family reads it: invented people and places. */

const id = (last: string): string => `018f0000-0000-7000-8000-0000000e${last.padStart(4, "0")}`;

export const OWN_WEDDING: ClientWeddingView = {
  id: id("1"),
  name: "Ananya & Kabir",
  status: "planning",
  holdMessage: null,
  dateFrom: "2027-02-12",
  dateTo: "2027-02-14",
  datesTentative: false,
  closedOn: null,
  readUntil: null,
  destination: { id: id("d1"), name: "Udaipur" },
  primaryHotel: { id: id("a1"), name: "Raj Niwas Palace" },
};

export const OWN_WEDDING_DETAIL: ClientWeddingDetail = {
  ...OWN_WEDDING,
  code: "AMPM-2027-014",
  guestEstimate: 250,
  guestEstimateConfirmed: false,
  hotels: [
    { id: id("a1"), name: "Raj Niwas Palace", destinationName: "Udaipur", role: "primary" },
    { id: id("a2"), name: "Bagh Mahal Retreat", destinationName: "Udaipur", role: "overflow" },
  ],
  venues: [{ id: id("b1"), name: "Gangaur Ghat", address: "Old City, Udaipur" }],
  family: [
    {
      id: id("f1"),
      name: "Ananya Sharma",
      relation: "Bride",
      phone: "+91 90000 00001",
      email: "ananya@example.com",
      isDecisionMaker: true,
      represents: { side: "bride", status: "active" },
      isYou: true,
    },
    {
      id: id("f2"),
      name: "Vikram Malhotra",
      relation: "Uncle",
      phone: null,
      email: "vikram@example.com",
      isDecisionMaker: false,
      represents: { side: "groom", status: "invited" },
      isYou: false,
    },
    {
      id: id("f3"),
      name: "Meera Sharma",
      relation: "Mother of the bride",
      phone: "+91 90000 00003",
      email: null,
      isDecisionMaker: false,
      represents: null,
      isYou: false,
    },
  ],
  team: [
    { id: id("c1"), name: "Ritu Kapoor", isLead: true, works: ["planning"] },
    { id: id("c2"), name: "Ishaan Sethi", isLead: false, works: ["design"] },
    { id: id("c3"), name: "Dev Rao", isLead: false, works: [] },
  ],
};

export const SANGEET: ClientFunction = {
  id: id("51"),
  type: { key: "sangeet", name: "Sangeet" },
  name: "Sangeet",
  functionDate: "2027-02-13",
  startTime: "19:30",
  endTime: "01:00",
  venue: { name: "Lakeside Lawn", hotelName: "Raj Niwas Palace", address: null },
  guestEstimate: 236,
  theme: null,
  dressCode: null,
  status: "planned",
  cancelledAt: null,
  sharedLines: 2,
};

export const SANGEET_DETAIL: ClientFunctionDetail = {
  ...SANGEET,
  theme: "Family performances and a DJ",
  dressCode: "Festive",
  programme: [
    {
      id: id("61"),
      startTime: "19:30",
      endTime: "20:15",
      title: "Welcome drinks and dhol",
      description: null,
    },
    {
      id: id("62"),
      startTime: "20:15",
      endTime: null,
      title: "Family performances",
      description: "Six songs",
    },
  ],
};

/** `me` once AMPM plans their wedding and weddings are switched on. */
export const onWedding = (me: MeResponse, features = ["weddings"]): MeResponse => ({
  ...me,
  features,
  entitlements: { ...me.entitlements, modules: [...me.entitlements.modules, "wedding_workspace"] },
});
