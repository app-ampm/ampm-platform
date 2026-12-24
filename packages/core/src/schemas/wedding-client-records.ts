import { z } from "zod";

import { uuid } from "./common";
import { hotelEnquiryStatus } from "./consultancy";
import { serviceAgreementStatus } from "./service-agreements";

const isoDate = z.iso.date();
const named = z.object({ id: uuid, name: z.string() });

/** A client's records that belong to no wedding yet, for one of theirs to take (GP-27, D-347). */
export const weddingClientRecords = z.object({
  savedHotels: z.array(z.object({ id: uuid, hotel: named, destinationName: z.string() })),
  enquiries: z.array(
    z.object({
      id: uuid,
      hotel: named,
      status: hotelEnquiryStatus,
      dateFrom: isoDate,
      dateTo: isoDate,
    }),
  ),
  serviceAgreements: z.array(
    z.object({ id: uuid, serviceName: z.string(), status: serviceAgreementStatus }),
  ),
});
export type WeddingClientRecords = z.infer<typeof weddingClientRecords>;

/** The same for the create page (TW-31), with the client's rough wedding dates. */
export const weddingAccountSetup = weddingClientRecords.extend({
  account: named,
  tentativeDateFrom: isoDate.nullable(),
  tentativeDateTo: isoDate.nullable(),
});
export type WeddingAccountSetup = z.infer<typeof weddingAccountSetup>;
