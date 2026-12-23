import {
  indiaDay,
  type ClientContract,
  type DocumentLinkView,
  type SupplierContract,
} from "@ampm/core";
import request from "supertest";
import { expect } from "vitest";

import { LocalIdentityAdapter } from "../src/identity/local.adapter.js";
import { inr, PM, SA, startBudget, type BudgetSuite } from "./budget-suite.js";
import { WEDDINGS, type WeddingsSuite } from "./weddings-suite.js";

type Call = WeddingsSuite["call"];
type Method = Parameters<Call>[1];

/** Which of the two kinds of contract a request is about, as its path names it. */
export type Kind = "client" | "suppliers";

/** The smallest bytes that sniff as a PDF: a contract's paper. */
export const PAPER = Buffer.from("%PDF-1.4\n% E2E signed contract\n%%EOF\n");

/** Today in India, the last day a contract can have been signed or a cost run up. */
export const TODAY = indiaDay(new Date());

/** The seeded hotel the suite's weddings and enquiries are at. */
export const HOTEL = "lake-pavilion-udaipur";

/** The budget suite, with contracts on its weddings. */
export interface ContractsSuite {
  readonly budget: BudgetSuite;
  readonly suite: BudgetSuite["suite"];
  /** One request to a wedding's contracts of a kind, `path` being what follows it. */
  at(
    subject: string,
    method: Method,
    projectId: string,
    kind: Kind,
    path?: string,
    body?: object,
  ): ReturnType<Call>;
  /** Puts the suite's hotel on a wedding, and answers its id. */
  hotel(projectId: string): Promise<string>;
  /** Writes one with a vendor, unless told otherwise, as the Super Admin. */
  write(projectId: string, extra?: object): Promise<SupplierContract>;
  /** Writes one with the client, as the Super Admin. */
  writeForClient(projectId: string, extra?: object): Promise<ClientContract>;
  read(projectId: string, id: string): Promise<SupplierContract>;
  /** Attaches a paper, as the Super Admin. */
  attach(projectId: string, id: string, kind?: Kind, bytes?: Buffer): Promise<request.Response>;
  move(projectId: string, id: string, body: object, kind?: Kind): ReturnType<Call>;
  /** Attaches its paper and marks it signed today, as the Super Admin. */
  sign(projectId: string, id: string, kind?: Kind): Promise<void>;
  /** A 15-minute link to its paper. */
  link(subject: string, projectId: string, id: string, kind?: Kind): ReturnType<Call>;
  /** What a link answers, which needs no login: the link is the right to it. */
  open(link: DocumentLinkView): Promise<request.Response>;
}

/**
 * Starts the budget suite (`startBudget`) with what the contract suites share.
 *
 * @example
 * let contracts: ContractsSuite;
 * beforeAll(async () => (contracts = await startContracts("E2E-Contracts")));
 */
export async function startContracts(tag: string): Promise<ContractsSuite> {
  const budget = await startBudget(tag);
  const { suite } = budget;
  const { call, prisma } = suite;
  const ok = async (sent: Promise<request.Response>) => {
    const res = await sent;
    expect(res.status, JSON.stringify(res.body)).toBeLessThan(300);
    return res.body.data;
  };
  const at: ContractsSuite["at"] = (subject, method, projectId, kind, path = "", body) =>
    call(subject, method, `${WEDDINGS}/${projectId}/contracts/${kind}${path}`, body);
  const move: ContractsSuite["move"] = (projectId, id, body, kind = "suppliers") =>
    at(SA, "post", projectId, kind, `/${id}/moves`, body);
  const attach: ContractsSuite["attach"] = async (
    projectId,
    id,
    kind = "suppliers",
    bytes = PAPER,
  ) => {
    const adapter = new LocalIdentityAdapter(process.env["IDENTITY_LOCAL_SECRET"] ?? "");
    return request(suite.app.getHttpServer())
      .post(`${WEDDINGS}/${projectId}/contracts/${kind}/${id}/file`)
      .set("authorization", `Bearer ${await adapter.mint(SA)}`)
      .set("content-type", "application/octet-stream")
      .send(bytes);
  };

  return {
    budget,
    suite,
    at,
    move,
    attach,
    hotel: async (projectId) => {
      const { id: hotelId } = await prisma.hotel.findUniqueOrThrow({
        where: { slug: HOTEL },
        select: { id: true },
      });
      await prisma.projectHotel.createMany({
        data: [{ projectId, hotelId, hotelRole: "primary" }],
        skipDuplicates: true,
      });
      return hotelId;
    },
    write: (projectId, extra) => {
      const usual = {
        title: "Flowers for three days",
        supplier: { party: "vendor", name: "Marigold Décor" },
        cost: inr(80_000),
      };
      return ok(at(SA, "post", projectId, "suppliers", "", { ...usual, ...extra }));
    },
    writeForClient: (projectId, extra) =>
      ok(
        at(SA, "post", projectId, "client", "", {
          title: "Planning the wedding",
          amount: inr(900_000),
          ...extra,
        }),
      ),
    read: async (projectId, id) => {
      const { items } = await ok(at(PM, "get", projectId, "suppliers"));
      return items.find((contract: SupplierContract) => contract.id === id);
    },
    sign: async (projectId, id, kind = "suppliers") => {
      await ok(attach(projectId, id, kind));
      await ok(move(projectId, id, { to: "signed", signedAt: TODAY }, kind));
    },
    link: (subject, projectId, id, kind = "suppliers") =>
      at(subject, "post", projectId, kind, `/${id}/file/link`),
    open: async ({ url }) => request(suite.app.getHttpServer()).get(url).buffer(true),
  };
}
