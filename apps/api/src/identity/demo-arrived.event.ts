import { defineEvent } from "../jobs/event-bus.js";

/** A demo prospect signed in (D-442): Sales sees on the lead that they are looking. */
export const demoArrived = defineEvent<{ readonly demoUserId: string }>("identity.demo_arrived");
