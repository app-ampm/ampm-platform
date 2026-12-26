import { useMutation } from "@tanstack/react-query";
import {
  acknowledged,
  signInGrant,
  signInResponse,
  type Acknowledged,
  type SignInCodeInput,
  type SignInGrant,
  type SignInRequest,
  type SignInResponse,
} from "@ampm/core";

import { useApiClient } from "../provider";

/*
 * AMPM's own staff sign-in (D-142): the password, then the authenticator code. Every call before the
 * session exists is anonymous: whoever is signing in is nobody yet, and a stale token must never go out.
 */

/**
 * Step one (`POST /auth/sign-in`): the email and password. Answers with a challenge for the code, or an
 * authenticator to add first when an administrator reset it. One message covers every refusal
 * (`SIGN_IN_ERRORS.invalidCredentials`), so the screen never learns which emails have accounts.
 *
 *   const step = await useSignIn().mutateAsync({ email, password });
 */
export function useSignIn() {
  const api = useApiClient();
  return useMutation<SignInResponse, Error, SignInRequest>({
    mutationFn: (body) =>
      api.request("/auth/sign-in", {
        method: "POST",
        body,
        schema: signInResponse,
        anonymous: true,
      }),
  });
}

/**
 * Step two (`POST /auth/sign-in/code`): the authenticator code, or a recovery code instead. Answers with
 * the access token; the caller stores it as the session. On the phone app it lasts for a wedding's days (D-415).
 *
 *   const { accessToken } = await useSignInCode().mutateAsync({ challenge, code });
 */
export function useSignInCode() {
  const api = useApiClient();
  return useMutation<SignInGrant, Error, SignInCodeInput>({
    mutationFn: (body) =>
      api.request("/auth/sign-in/code", {
        method: "POST",
        body: api.held ? { ...body, isOnPhone: true } : body,
        schema: signInGrant,
        anonymous: true,
      }),
  });
}

/** How long the goodbye may take: nobody waits for it, and nothing is held for it. */
const SIGN_OUT_PATIENCE_MS = 10_000;

/**
 * Ends a session on the server (`POST /auth/sign-out`) with its own token, which the app has let go of by then: what a
 * phone keeps goes at once, whether or not AMPM can be reached.
 *
 *   useSignOut().mutate({ accessToken });
 */
export function useSignOut() {
  const api = useApiClient();
  return useMutation<Acknowledged, Error, { readonly accessToken: string }>({
    mutationFn: ({ accessToken }) =>
      api.request("/auth/sign-out", {
        ...{ method: "POST", schema: acknowledged, patienceMs: SIGN_OUT_PATIENCE_MS },
        accessToken,
      }),
  });
}
