import { useMutation } from "@tanstack/react-query";
import {
  clientActivationCodeSent,
  clientCodeSent,
  signInGrant,
  type ClientActivationCodeSent,
  type ClientActivationConfirmRequest,
  type ClientCodeRequest,
  type ClientCodeSent,
  type ClientSignInInput,
  type DemoEntryRequest,
  type InvitationTokenRequest,
  type SignInGrant,
} from "@ampm/core";

import { useApiClient } from "../provider";

/*
 * Client sign-in by a one-time code sent to the mobile and the email AMPM has on file (D-147, D-442). Every call is anonymous:
 * whoever is signing in is nobody yet, and a stale token must never go out with these requests.
 */

/**
 * Ask for a sign-in code with a mobile or an email (`POST /auth/client/code`). One code goes to both of the account's
 * addresses, and `by` says how codes travel now; one that nothing could carry comes back as `screenCode`, for the screen
 * to show. An address with no client gets the same answer, without a code.
 *
 *   const sent = await useRequestClientCode().mutateAsync({ phone });
 */
export function useRequestClientCode() {
  const api = useApiClient();
  return useMutation<ClientCodeSent, Error, ClientCodeRequest>({
    mutationFn: (body) =>
      api.request("/auth/client/code", {
        method: "POST",
        body,
        schema: clientCodeSent,
        anonymous: true,
      }),
  });
}

/**
 * Exchange the mobile or email and its code for a session (`POST /auth/client/sign-in`); the caller stores the
 * returned token as the session.
 *
 *   const { accessToken } = await useClientSignIn().mutateAsync({ phone, code });
 */
export function useClientSignIn() {
  const api = useApiClient();
  return useMutation<SignInGrant, Error, ClientSignInInput>({
    mutationFn: (body) =>
      api.request("/auth/client/sign-in", {
        method: "POST",
        body,
        schema: signInGrant,
        anonymous: true,
      }),
  });
}

/**
 * Exchange the entry the website was given for a session in the demo it opened (`POST /auth/demo/enter`, D-442). It works
 * once, for a few minutes; after that they sign in with a code.
 *
 *   const { accessToken } = await useEnterDemo().mutateAsync({ entry });
 */
export function useEnterDemo() {
  const api = useApiClient();
  return useMutation<SignInGrant, Error, DemoEntryRequest>({
    mutationFn: (body) =>
      api.request("/auth/demo/enter", {
        method: "POST",
        body,
        schema: signInGrant,
        anonymous: true,
      }),
  });
}

/**
 * Send an invited client's activation code to the mobile on file (`POST /auth/activation/client/code`),
 * answered with that mobile masked and, while SMS delivery is not live, the code to show on screen.
 *
 *   const sent = await useSendClientActivationCode().mutateAsync({ token });
 */
export function useSendClientActivationCode() {
  const api = useApiClient();
  return useMutation<ClientActivationCodeSent, Error, InvitationTokenRequest>({
    mutationFn: (body) =>
      api.request("/auth/activation/client/code", {
        method: "POST",
        body,
        schema: clientActivationCodeSent,
        anonymous: true,
      }),
  });
}

/**
 * Activate an invited client with the invitation and the code (`POST /auth/activation/client/confirm`);
 * the account turns active and the returned token starts the session.
 *
 *   const { accessToken } = await useConfirmClientActivation().mutateAsync({ token, code });
 */
export function useConfirmClientActivation() {
  const api = useApiClient();
  return useMutation<SignInGrant, Error, ClientActivationConfirmRequest>({
    mutationFn: (body) =>
      api.request("/auth/activation/client/confirm", {
        method: "POST",
        body,
        schema: signInGrant,
        anonymous: true,
      }),
  });
}
