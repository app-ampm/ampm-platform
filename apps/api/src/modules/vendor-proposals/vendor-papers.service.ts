import { Injectable } from "@nestjs/common";
import type { VendorProposalStatus } from "@ampm/core";
import { can } from "@ampm/policy";

import { toPolicyPrincipal, type Principal } from "../../policy/principal.types.js";
import type { WeddingPaper, WeddingPaperSource } from "../documents/wedding-papers.js";
import { quoteOwner } from "./quotes/vendor-quote-files.service.js";
import { VendorQuotesRepository, type VendorQuoteRow } from "./quotes/vendor-quotes.repository.js";
import { proposalOwner } from "./vendor-proposal-files.service.js";
import { VENDOR_PROPOSALS, VENDOR_QUOTES } from "./vendor-proposal-keys.js";
import {
  VendorProposalsRepository,
  type ClientProposalRow,
} from "./vendor-proposals.repository.js";

/** Versions that stand for nothing any more: one that a newer one replaced, and one AMPM took back. */
const OVER: readonly VendorProposalStatus[] = ["superseded", "withdrawn"];

// Both kinds of file are named after the vendor already.
const NAMED = { about: null, asks: null } as const;

function proposalPaper(row: ClientProposalRow): WeddingPaper[] {
  if (row.documentId === null || OVER.includes(row.status)) return [];
  return [
    {
      ...NAMED,
      documentId: row.documentId,
      owner: proposalOwner(row.id),
      source: "vendor_proposal",
      isWithFamily: row.sharedAt !== null,
    },
  ];
}

/** The last each vendor asked: the ones before it are read beside it, on the vendor's page. */
function newestQuotes(rows: readonly VendorQuoteRow[]): VendorQuoteRow[] {
  const seen = new Set<string>();
  return rows.filter(({ vendorAssignmentId: vendor }) => !seen.has(vendor) && seen.add(vendor));
}

const quotePaper = (row: VendorQuoteRow): WeddingPaper[] =>
  row.documentId === null
    ? []
    : [
        {
          ...NAMED,
          documentId: row.documentId,
          owner: quoteOwner(row),
          source: "vendor_quote",
          isWithFamily: false,
        },
      ];

/**
 * The files of what a wedding's vendors cost, for the list of its files (D-339): the prices the family is offered,
 * and, for those who read them, what the vendors asked AMPM, which no client ever sees.
 */
@Injectable()
export class VendorPapers implements WeddingPaperSource {
  constructor(
    private readonly proposals: VendorProposalsRepository,
    private readonly quotes: VendorQuotesRepository,
  ) {}

  async forTeam(principal: Principal, projectId: string): Promise<readonly WeddingPaper[]> {
    const reads = (key: string) => can(toPolicyPrincipal(principal), `${key}.read`, { projectId });
    const [proposals, quotes] = await Promise.all([
      reads(VENDOR_PROPOSALS) ? this.proposals.list({ projectId }) : [],
      reads(VENDOR_QUOTES) ? this.quotes.list({ projectId }) : [],
    ]);
    return [...proposals.flatMap(proposalPaper), ...newestQuotes(quotes).flatMap(quotePaper)];
  }

  async forFamily(projectId: string): Promise<readonly WeddingPaper[]> {
    return (await this.proposals.shown(projectId)).flatMap(proposalPaper);
  }
}
