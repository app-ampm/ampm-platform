import { Injectable } from "@nestjs/common";
import {
  ACTIVATION_ERRORS,
  errors,
  maskPhone,
  SIGN_IN_ERRORS,
  type ClientActivationCodeSent,
  type ClientActivationConfirmRequest,
  type InvitationTokenRequest,
  type SignInGrant,
} from "@ampm/core";

import { PrismaService } from "../../db/prisma.service.js";
import { AuthTokenService, type ValidInvite } from "../../identity/auth-token.service.js";
import { ClientUserService } from "../../identity/client-user.service.js";
import { AuditService } from "../../policy/audit.service.js";
import { ClientCodes } from "./client-codes.service.js";
import { ClientLoginsRepository } from "./client-logins.repository.js";
import { CredentialsRepository, type CredentialRecord } from "./credentials.repository.js";
import { CLIENT_TOKEN_TTL, SignInGrants } from "./sign-in-grant.js";

/** What this client's codes are counted under; refused when AMPM has neither a mobile nor an email for them. */
function addressOf({ phone, email }: CredentialRecord): string {
  const address = phone ?? email;
  if (!address) throw errors.conflict(SIGN_IN_ERRORS.noMobileOnFile);
  return address;
}

/**
 * Activating an invited client (D-147): the invitation link sends a one-time code to the mobile AMPM has
 * on file, and to their email with it (D-442), and the code turns the account active and signs the client in. No
 * password, no authenticator: the code is the client's credential. Staff invitations keep their own activation
 * (password and authenticator, D-142).
 */
@Injectable()
export class ClientActivationService {
  constructor(
    private readonly codes: ClientCodes,
    private readonly tokens: AuthTokenService,
    private readonly credentials: CredentialsRepository,
    private readonly logins: ClientLoginsRepository,
    private readonly clientUsers: ClientUserService,
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly grants: SignInGrants,
  ) {}

  /** Sends the activation code to the invited client's email and mobile, which the answer shows masked when there is one. */
  async sendCode(request: InvitationTokenRequest): Promise<ClientActivationCodeSent> {
    const { user } = await this.invitedClient(request.token);
    const { phone, email } = user;
    const address = addressOf(user);
    await this.assertOwnMobile(user);
    await this.codes.allow(address);
    const sent = await this.codes.send({ id: user.id, phone, email });
    return { ...sent, maskedPhone: phone && maskPhone(phone) };
  }

  /** Spends the code and the invitation, activates the account and starts its session. */
  async confirm(
    request: ClientActivationConfirmRequest,
    now: Date = new Date(),
  ): Promise<SignInGrant> {
    const { invite, user } = await this.invitedClient(request.token);
    await this.assertOwnMobile(user);
    await this.codes.allowTry(addressOf(user));
    await this.codes.verify(user, request.code);
    const identitySubject = user.identitySubject ?? `ampm:${user.id}`;
    await this.activate(invite, user, identitySubject);
    return this.grants.grant({ ...user, identitySubject }, now, CLIENT_TOKEN_TTL);
  }

  /** Refuses a mobile another active client already has: a shared number would match no one at sign-in and lock both out. */
  private async assertOwnMobile({ id, phone }: CredentialRecord): Promise<void> {
    if (phone && (await this.logins.countOtherClients(phone, id)) > 0) {
      throw errors.conflict(SIGN_IN_ERRORS.mobileInUse);
    }
  }

  /** The live invitation and its still-invited client account, or the refusals the screen knows. */
  private async invitedClient(
    raw: string,
  ): Promise<{ invite: ValidInvite; user: CredentialRecord }> {
    const invite = await this.tokens.findValidInvite(raw);
    const user = invite ? await this.credentials.findById(invite.userId) : null;
    if (!invite || !user) throw errors.unauthenticated(ACTIVATION_ERRORS.invalidInvite);
    if (user.status !== "invited") throw errors.conflict(ACTIVATION_ERRORS.alreadyActive);
    if (user.userType !== "client") {
      const message = "Staff accounts are activated with a password and an authenticator";
      throw errors.validation([{ path: "token", message }], message);
    }
    return { invite, user };
  }

  /** In one transaction: spend the invitation, activate the account, join its weddings, audit. */
  private async activate(
    invite: ValidInvite,
    user: CredentialRecord,
    identitySubject: string,
  ): Promise<void> {
    await this.prisma.$transaction(async (tx) => {
      if (!(await this.tokens.markUsedIfLive(invite.id, tx))) {
        throw errors.conflict(ACTIVATION_ERRORS.inviteUsed);
      }
      await tx.user.update({
        where: { id: user.id },
        data: { identitySubject, status: "active" },
      });
      await this.clientUsers.acceptWeddings(user.id, tx);
      await this.audit.record(
        {
          action: "update",
          entityType: "user",
          entityId: user.id,
          before: { status: "invited" },
          after: { status: "active", via: "client_code" },
        },
        tx,
      );
    });
  }
}
