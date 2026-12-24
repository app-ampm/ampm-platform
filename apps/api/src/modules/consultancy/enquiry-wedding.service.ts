import { Injectable } from "@nestjs/common";

import { ClientWeddingGate } from "../../policy/client-wedding-gate.js";
import { WeddingAbout } from "../projects/wedding-about.service.js";

/**
 * Which wedding a hotel enquiry a client sends is for (D-347): their only one that is not finished, so the
 * team planning it works the enquiry with the rest, and null when there is none, or no telling which. While
 * that wedding is on hold nothing new is sent for it (409), whatever their own plan still lets them do.
 */
@Injectable()
export class EnquiryWedding {
  constructor(
    private readonly weddings: WeddingAbout,
    private readonly gate: ClientWeddingGate,
  ) {}

  async forClient(accountId: string): Promise<string | null> {
    const projectId = await this.weddings.joinedBy(accountId);
    await this.gate.assertOpen(projectId);
    return projectId;
  }
}
