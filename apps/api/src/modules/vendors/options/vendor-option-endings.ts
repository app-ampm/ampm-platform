import { Injectable } from "@nestjs/common";

import type { Prisma } from "../../../generated/prisma/client.js";

/** Something of a vendor on a wedding that ends with it, such as a price the family is still deciding on. */
export interface EndsWithOption {
  /** Ends it inside the change that ends the option, which is held. */
  optionEnded(optionId: string, actorId: string, tx: Prisma.TransactionClient): Promise<void>;
}

/**
 * What ends when a vendor is taken off a wedding, or turned down. Each module above this one adds its own as it
 * starts, so that vendors import none of them (architecture §5, D-332).
 *
 * @example
 * onModuleInit() { this.endings.register(this); }
 */
@Injectable()
export class VendorOptionEndings {
  private readonly parts: EndsWithOption[] = [];

  register(part: EndsWithOption): void {
    this.parts.push(part);
  }

  async ended(optionId: string, actorId: string, tx: Prisma.TransactionClient): Promise<void> {
    for (const part of this.parts) await part.optionEnded(optionId, actorId, tx);
  }
}
