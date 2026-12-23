import { Module } from "@nestjs/common";

import { WeddingLedger } from "./wedding-ledger.js";

/** Module B — CRM: the payments ledger, for the modules a wedding's money belongs to (D-325). */
@Module({ providers: [WeddingLedger], exports: [WeddingLedger] })
export class WeddingLedgerModule {}
