/** What an identity adapter proves about a caller: who they are at the identity service, nothing more. */
export interface VerifiedIdentity {
  /** The provider's stable subject (`sub`), stored on `users.identity_subject`. */
  readonly subject: string;
  readonly provider: "local" | "ampm";
  /** The access token's `jti`; the key of the server-side session (D-033). */
  readonly tokenId: string;
  /** The access token's expiry (`exp`); the session row is kept until then so revocation holds (A2). */
  readonly expiresAt: Date;
  readonly email: string | null;
  readonly phone: string | null;
  /** The mark of the browser the token was made for (`requireSameBrowser`), or null: it goes anywhere. */
  readonly browserMark: string | null;
}

export interface IdentityAdapter {
  /**
   * Verifies an access token's signature, issuer, audience, expiry and use; throws `unauthenticated` otherwise. Whoever
   * takes a token off a request asks `requireSameBrowser` as well.
   */
  verifyAccessToken(token: string): Promise<VerifiedIdentity>;
}

export const IDENTITY_ADAPTER = Symbol("IDENTITY_ADAPTER");
