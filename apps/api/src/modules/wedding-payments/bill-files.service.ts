import { Injectable } from "@nestjs/common";
import type { DocumentLinkView } from "@ampm/core";

import type { Access } from "../../common/request-context.js";
import type { Principal } from "../../policy/principal.types.js";
import { billsWithin } from "./bills.service.js";
import { InvoiceFiles } from "./invoice-files.service.js";
import type { InvoiceAt } from "./issued-invoices.service.js";

/** The PDF of a hotel's or a vendor's invoice (D-325), for those who reach that side's (permission-matrix §5.7). */
@Injectable()
export class BillFiles {
  constructor(private readonly files: InvoiceFiles) {}

  /** The first copy comes from whoever writes it down; another, only from who may change it. */
  attach(principal: Principal, access: Access, at: InvoiceAt, bytes: Buffer): Promise<void> {
    const among = billsWithin(principal, "create", at.projectId);
    const mayReplace = billsWithin(principal, "update", at.projectId).length > 0;
    return this.files.attach(principal, access, at, { among, bytes, mayReplace });
  }

  link(principal: Principal, access: Access, at: InvoiceAt): Promise<DocumentLinkView> {
    return this.files.link(principal, access, at, billsWithin(principal, "read", at.projectId));
  }
}
