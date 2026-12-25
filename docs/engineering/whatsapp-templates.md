# WhatsApp templates and the provider seam (D-244)

AMPM sends WhatsApp messages only as templates approved on its WhatsApp Business account: a business may not start a conversation with free text. This page holds the wording to submit for approval and the steps to plug in a provider once AMPM chooses one (T-4 is still open).

## Until a provider is chosen

Every WhatsApp notice goes by email, as before. The API reports WhatsApp as not live (`NotificationAdapters.isLive("whatsapp")` is false), so a notice asked for by WhatsApp is written as an email even for a client who opted in. Nothing is lost to the console stub.

## When a notice goes by WhatsApp

A notice asked for by WhatsApp goes by WhatsApp only when all of these hold:

1. a provider is live;
2. the template has a WhatsApp version whose `providerTemplateId` names an approved template;
3. the client opted in (U-10, D-211);
4. the client left WhatsApp on for that topic.

Otherwise it goes by email, under the email preference. If the provider refuses it (the template was rejected or paused, or the number is not on WhatsApp), or if every attempt fails, or if the client has no mobile on record, the same notice is sent again by email.

## The templates to submit

Category **Utility**, language **English**. The placeholders are filled in this order from the notice's values (`params` in `packages/core/src/schemas/notification-templates.ts`). If Meta approves a template under another name, the Super Admin changes its provider template ID in the admin console's Templates section (configuration `notification.templates`).

A template saved in the database wins over the one in code. A copy saved before D-244 has no WhatsApp version, so its notice stays on email: before switching a provider on, check in Templates that all three show one, and add it where it is missing.

| Name                  | Sent for                                                                | Values                                                | Wording to submit                                                                                                                                                                                     |
| --------------------- | ----------------------------------------------------------------------- | ----------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `ampm_chat_reply`     | AMPM replied in chat while the client's app was closed (`chat.message`) | 1 name, 2 who replied, 3 conversation subject, 4 link | Hi {{1}}, {{2}} from AMPM replied in your conversation "{{3}}". Open it to read and reply: {{4}}                                                                                                      |
| `ampm_account_paused` | The client's account was suspended (`client_account.suspended`)         | 1 name                                                | Hi {{1}}, your AMPM account has been paused, so you can't sign in to the app for now. Your saved hotels, enquiries and records are kept. Please contact your AMPM relationship manager to restore it. |
| `ampm_account_active` | The account was restored (`client_account.reinstated`)                  | 1 name                                                | Hi {{1}}, your AMPM account is active again. You can sign in to the app with a code sent to your mobile.                                                                                              |

None of these carries an amount, a reason for a suspension or the text of a chat message.

### To wedding guests (phase 3, D-372)

One template for each kind of message, in **English** and again in **Hindi** (the same name with `_hi`). A guest's household is written to on WhatsApp only when it said yes to it; everybody else gets the email, or the team sends the message from its own WhatsApp. The words of the family stand in {{2}}: WhatsApp takes no line breaks in a value, so they go as one line, and a provider that finds them too long refuses the message, which then goes by email. Ask the provider which category these fall under: Meta may count an invitation as **Marketing**, which is priced and limited differently.

| Name                       | Values                                                               | Wording to submit                                                                                                                                                            |
| -------------------------- | -------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `ampm_guest_save_the_date` | 1 household, 2 the family's words, 3 wedding                         | Namaste {{1}}, {{2}} AMPM sends you this for {{3}}.                                                                                                                          |
| `ampm_guest_invitation`    | 1 household, 2 the family's words, 3 link, 4 whom to ring, 5 wedding | Namaste {{1}}, {{2}} Open your invitation and reply here: {{3}} This link is for your household alone, so please keep it to yourselves. {{4}} AMPM sends you this for {{5}}. |
| `ampm_guest_reminder`      | the same five                                                        | Namaste {{1}}, {{2}} You can still reply here: {{3}} This link is for your household alone, so please keep it to yourselves. {{4}} AMPM sends you this for {{5}}.            |
| `ampm_guest_update`        | the same five                                                        | Namaste {{1}}, {{2}} Your invitation has the latest: {{3}} This link is for your household alone, so please keep it to yourselves. {{4}} AMPM sends you this for {{5}}.      |

The Hindi wording of each is in [guest-pages-hindi.md](../guest-pages-hindi.md), under "Messages to guests"; it is submitted once AMPM has read it.

## Plugging in a provider

1. Write a `WhatsappTransport` for the provider (`apps/api/src/modules/admin/notification/whatsapp.adapter.ts` states what it must do). It sends a template message and throws `WhatsappProviderError` with `permanent: true` for a final no. Give it request-shape contract tests, as `sms-transports.contract.spec.ts` does for SMS.
2. Read its settings in `apps/api/src/env.ts`, wire `new TemplateWhatsappAdapter(transport, logger)` for the `whatsapp` channel in `buildAdapters` (`notification.module.ts`), and report it live.
3. Try it against the provider's sandbox with AMPM's test number, then submit the templates above.
4. Add the provider's delivery-status webhook (delivered, read, failed) the way the email bounces are taken in (D-213).
