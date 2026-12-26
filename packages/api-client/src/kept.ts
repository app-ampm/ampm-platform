/* What a phone keeps of its owner's weddings and does without a signal, for the app's own store of it. */

export * from "./kept-paths"; // which addresses, and for whom (D-412)
export * from "./kept-own-paths"; // the same on a family's phone (D-417)
export { isKeptList, keptList, type KeptRecords } from "./kept-lists";
export type * from "./kept-answers";
export { answerWith } from "./day-places"; // a change made on the phone, before AMPM has it (D-413)
export { nameIn, readAt } from "./day-names";
export * from "./hooks/use-phone-standing";
export { phoneOf, type ConnectPhone } from "./day-phone";
export { isThroughPhone } from "./through-phone";
export type { ThroughPhone } from "./client";
