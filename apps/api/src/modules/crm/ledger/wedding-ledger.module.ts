import { Module } from "@nestjs/common";

import { PaymentBook } from "./payment-book.js";
import { WeddingLedger } from "./wedding-ledger.js";

/** Module B — CRM: the payments ledger, for the modules a wedding's money belongs to (D-325) and for AMPM's books (D-343). */
@Module({ providers: [WeddingLedger, PaymentBook], exports: [WeddingLedger, PaymentBook] })
export class WeddingLedgerModule {}
