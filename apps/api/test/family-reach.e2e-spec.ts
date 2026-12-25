import { RequestMethod } from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { controllerRoutes, handlerOf } from "../src/policy/testing/controller-routes.js";
import { newestOf } from "./designs-suite.js";
import { startGuests } from "./guests-suite.js";
import { startInvitations } from "./invitations-suite.js";
import { startVendorProposals } from "./vendor-proposals-suite.js";
import { weddingFilesOn } from "./wedding-files-suite.js";
import type { Login, WeddingsSuite } from "./weddings-suite.js";

/** What each part of an address stands for, for one wedding: ":designId" to the id of a design of its. */
type Records = Readonly<Record<string, string>>;
interface Route {
  readonly method: "get" | "post";
  /** "projects/weddings/:projectId/designs/:designId" */
  readonly path: string;
}

const reflector = new Reflector();
/** The metadata key Nest keeps a path under. */
const PATH = "path";
const FAMILY = /^(projects\/weddings\/|approvals\/:|client-requests\/:)/;
/** Those behind the guests' own switch, which only their own half turns on. */
const OF_GUESTS = /\/:projectId\/guests/;

/** Every address of a family's wedding that names a record, as the controllers declare them: a new one joins by itself. */
const routes: readonly Route[] = controllerRoutes()
  .map((route) => ({
    method: route.method === RequestMethod.GET ? ("get" as const) : ("post" as const),
    path: [route.cls, handlerOf(route)]
      .map((part) => reflector.get<string>(PATH, part))
      .filter((part) => part !== "/")
      .join("/"),
  }))
  .filter(({ path }) => FAMILY.test(path) && path.includes(":"));

/** The records a request names: ["projectId", "designId"]. "None of these" names its vendors in its body. */
const partsOf = ({ path }: Route) => [
  ...[...path.matchAll(/:(\w+)/g)].map(([, name]) => name ?? ""),
  ...(path.endsWith("/none") ? ["optionId"] : []),
];
const addressOf = ({ path }: Route, records: Records) =>
  `/${path.replace(/:(\w+)/g, (_, name: string) => records[name] ?? "")}`;

/** What a request must say to get as far as the record it is about. */
const BODIES: readonly (readonly [RegExp, (records: Records) => object])[] = [
  [/programme\/link$/, () => ({ as: "pdf", functionId: null })],
  [/vendors\/none$/, ({ optionId }) => ({ optionIds: [optionId], comment: "Somebody louder" })],
  [/vendors\/:optionId\/decision$/, () => ({ decision: "selected" })],
  [/approvals\/:approvalId\/decision$/, () => ({ decision: "approved" })],
  [/(comments|messages)$/, () => ({ body: "Is it lit at night?" })],
];
const bodyOf = ({ path }: Route, records: Records) =>
  BODIES.find(([at]) => at.test(path))?.[1](records);

describe("One wedding's family and another's, of the same client account (e2e)", () => {
  /** The addresses each half has tried, so that none is left out of both. */
  const tried = new Set<string>();

  /** Asks for everything of one wedding as the family of the other, by its own address and through theirs. */
  async function isClosed(
    suite: WeddingsSuite,
    records: Records,
    { theirs, other }: { readonly theirs: Login; readonly other: Login & { projectId: string } },
    isOfGuests = false,
  ): Promise<void> {
    const reachable = routes.filter(
      (route) =>
        OF_GUESTS.test(route.path) === isOfGuests &&
        partsOf(route).every((name) => name in records),
    );
    const ask = (who: Login, route: Route, of: Records) =>
      route.path.endsWith("/files") && route.method === "post"
        ? weddingFilesOn(suite).tryTheirAdd(who.subject, of["projectId"] ?? "")
        : suite.call(who.subject, route.method, addressOf(route, of), bodyOf(route, of));
    const answers: Record<string, number> = {};
    for (const route of reachable) {
      const name = `${route.method} ${route.path}`;
      tried.add(name);
      answers[name] = (await ask(other, route, records)).status;
      if (partsOf(route).length > 1 && route.path.includes(":projectId")) {
        const through = await ask(other, route, { ...records, projectId: other.projectId });
        answers[`${name}, through their own wedding`] = through.status;
      }
      // And it is there: an address nobody can read would prove nothing.
      if (route.method === "get") {
        expect((await ask(theirs, route, records)).status, name).toBe(200);
      }
    }
    expect(Object.entries(answers).filter(([, status]) => status !== 404)).toEqual([]);
  }

  describe("its functions, designs, invitations, files, requests and answers", () => {
    let invitations: Awaited<ReturnType<typeof startInvitations>>;
    beforeAll(async () => (invitations = await startInvitations("E2E-ReachA")));
    afterAll(async () => invitations.designs.suite.close());

    it("AC-06.3: are not there for the other family, whichever way they ask", async () => {
      const { designs } = invitations;
      const { suite, functions } = designs;
      const [projectId, another] = [await designs.wedding("One"), await designs.wedding("Two")];
      const theirs = await designs.approver("one", projectId);
      const other = { ...(await designs.approver("two", another)), projectId: another };
      const design = await designs.shown(projectId, "Sangeet stage");
      const invitation = await invitations.shown(projectId, "The card");
      await weddingFilesOn(suite).tryTheirAdd(theirs.subject, projectId);
      const [file] = await weddingFilesOn(suite).theirs(theirs, projectId);
      const asked = { projectId, requestType: "question", description: "Is there parking?" };
      const request = await designs.ok(
        suite.call(theirs.subject, "post", "/client-requests", asked),
      );
      const records = {
        projectId,
        functionId: (await functions.add(projectId)).id,
        designId: design.id,
        versionId: newestOf(design)?.id ?? "",
        approvalId: newestOf(design)?.approvalId ?? "",
        invitationId: invitation.id,
        fileId: file?.id ?? "",
        requestId: request.id,
      };
      await isClosed(suite, records, { theirs, other });
      expect((await suite.call(other.subject, "post", "/client-requests", asked)).status).toBe(404);
    });
  });

  describe("its vendors, prices and budget", () => {
    let prices: Awaited<ReturnType<typeof startVendorProposals>>;
    beforeAll(async () => (prices = await startVendorProposals("E2E-ReachB")));
    afterAll(async () => prices.suite.close());

    it("AC-06.3: are not there for the other family, whichever way they ask", async () => {
      const { options, suite } = prices;
      const [projectId, another] = [await options.wedding("One"), await options.wedding("Two")];
      const theirs = await options.approver("one", projectId);
      const other = { ...(await options.approver("two", another)), projectId: another };
      const offered = await prices.offered(projectId, "Reach Lens");
      // The line is theirs to read once they said yes to what is on it.
      await prices.ok(prices.answer(theirs, offered.approvalId, { decision: "approved" }));
      const records = {
        projectId,
        optionId: offered.optionId,
        proposalId: offered.id,
        approvalId: offered.approvalId ?? "",
        lineId: offered.budgetLine?.id ?? "",
      };
      await isClosed(suite, records, { theirs, other });
    });
  });

  describe("its guests", () => {
    let guests: Awaited<ReturnType<typeof startGuests>>;
    beforeAll(async () => (guests = await startGuests("E2E-ReachC")));
    afterAll(async () => guests.suite.close());

    it("AC-06.3: are not there for the other family, whichever way they ask", async () => {
      const { suite, rsvp, on } = guests;
      const shown = async (name: string) => {
        const id = await guests.guestWedding(name);
        const { data } = (await on(rsvp.subject, "get", id, "/guest-settings")).body;
        const settings = { ...data, isShownToFamily: true };
        const saved = await on(rsvp.subject, "put", id, "/guest-settings", settings);
        expect(saved.status).toBe(200);
        return id;
      };
      // Both families read their own guests, so that nothing but whose they are closes these to the other one.
      const [projectId, another] = [await shown("One"), await shown("Two")];
      const theirs = await suite.family("one", projectId);
      const other = { ...(await suite.family("two", another)), projectId: another };
      const home = await guests.household(projectId);
      // A household is theirs to read once somebody in it is asked to something.
      const { id: functionId } = await guests.add(projectId);
      await guests.answer(projectId, home.guests[0]?.id ?? "", functionId, "attending");
      const records = { projectId, householdId: home.id };
      await isClosed(suite, records, { theirs, other }, true);
    });
  });

  it("AC-06.3: leaves no address of a family's out", () => {
    expect(tried.size).toBeGreaterThan(20);
    expect(
      routes.map(({ method, path }) => `${method} ${path}`).filter((r) => !tried.has(r)),
    ).toEqual([]);
  });
});
