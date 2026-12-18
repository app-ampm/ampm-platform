import { Injectable } from "@nestjs/common";
import {
  errors,
  LEGAL_CONSENT_STALE,
  legalConsentRequired,
  type LegalConsentRequest,
  type LegalConsentStatus,
} from "@ampm/core";

import { PrismaService } from "../../db/prisma.service.js";
import { AuditService } from "../../policy/audit.service.js";
import { ConfigService } from "./config/config.service.js";
import { LegalConsentRepository, type LegalAcceptanceRow } from "./legal-consent.repository.js";

/**
 * Consent to the privacy notice and the terms (D-231, W-13). The versions in force are configuration
 * `legal.versions`; anyone signed in (staff, client or demo) whose latest acceptance is behind either is
 * `required` to accept, which the apps ask right after activation or sign-in. Accepting records a row
 * with the versions shown, and refuses versions no longer in force, so no one accepts a text they did
 * not see. Accepting the versions already accepted writes nothing.
 *
 * @example
 * await consent.accept(userId, { privacyVersion: "2026-10", termsVersion: "2026-10" });
 */
@Injectable()
export class LegalConsentService {
  constructor(
    private readonly acceptances: LegalConsentRepository,
    private readonly config: ConfigService,
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  /** Where the person stands against the versions in force. */
  async status(userId: string): Promise<LegalConsentStatus> {
    const [current, latest] = await Promise.all([
      this.config.get("legal.versions"),
      this.acceptances.latest(userId),
    ]);
    return {
      privacyVersion: current.privacy,
      termsVersion: current.terms,
      acceptedPrivacyVersion: latest?.privacyVersion ?? null,
      acceptedTermsVersion: latest?.termsVersion ?? null,
      required: legalConsentRequired(current, latest),
    };
  }

  /** Records the acceptance of the versions in force; 409 when the screen showed older ones. */
  async accept(userId: string, request: LegalConsentRequest): Promise<LegalConsentStatus> {
    const current = await this.config.get("legal.versions");
    if (request.privacyVersion !== current.privacy || request.termsVersion !== current.terms) {
      throw errors.conflict(LEGAL_CONSENT_STALE);
    }
    const latest = await this.acceptances.latest(userId);
    if (legalConsentRequired(current, latest)) await this.record(userId, request);
    return this.status(userId);
  }

  /** The row and its audit, in one transaction. */
  private async record(userId: string, request: LegalConsentRequest): Promise<LegalAcceptanceRow> {
    return this.prisma.$transaction(async (tx) => {
      const row = await this.acceptances.create(userId, request, tx);
      await this.audit.record(
        {
          action: "create",
          entityType: "legal_acceptance",
          entityId: row.id,
          after: { userId, privacyVersion: row.privacyVersion, termsVersion: row.termsVersion },
          maskImages: false,
        },
        tx,
      );
      return row;
    });
  }
}
