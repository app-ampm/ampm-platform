# WhatsApp templates and the provider seam (D-244)

AMPM sends WhatsApp messages only as templates approved on its WhatsApp Business account: a business may not start a conversation with free text. This page holds the wording to submit for approval and the steps to switch WhatsApp on. The provider is Meta itself, through its Cloud API (T-4, D-438).

## Until WhatsApp is switched on

Every WhatsApp notice goes by email, as before. The API reports WhatsApp as not live (`NotificationAdapters.isLive("whatsapp")` is false), so a notice asked for by WhatsApp is written as an email even for a client who opted in. Nothing is lost to the console stub.

## Sign-in codes (D-442)

The code that opens the website's demo, and the one a client or demo prospect signs in with, goes to their mobile by WhatsApp and to their email, the same code to both. It needs one template of its own, in Meta's **Authentication** category, and none of the four conditions below: whoever types their number and asks for a code has asked for this message.

| Name | Category | What to choose at Meta |
| --- | --- | --- |
| `ampm_sign_in_code` | **Authentication**, language **English** | Code delivery **Copy code**; "Add security recommendation" on; "Add expiry time for the code" on, **5 minutes**. Meta writes the text itself ("*123456* is your verification code…"); there is nothing to word |

Numbers from every country are written to, so check at Meta that the account may send authentication messages outside India, and what each country costs: Meta prices them by the country of the number. At most 300 codes a day go to mobiles for the demo, for everybody together; past that the code still goes by email.

Until WhatsApp is switched on, an Indian mobile gets the code by SMS if that is wired; so it does when it asks for another code within 15 minutes of one that Meta didn't report as delivered, for example because the number isn't on WhatsApp ([runbook](../../deploy/app-ampmverse/production-setup.md), "Wiring SMS"), and the email carries it either way. While neither WhatsApp nor SMS is there, the website asks for an email before it sends a demo code.

## When a notice goes by WhatsApp

A notice asked for by WhatsApp goes by WhatsApp only when all of these hold:

1. Meta's keys are on the Developer page (or in the server's settings);
2. the template has a WhatsApp version whose `providerTemplateId` names an approved template;
3. the client opted in (U-10, D-211);
4. the client left WhatsApp on for that topic.

Otherwise it goes by email, under the email preference. If the provider refuses it (the template was rejected or paused), or if every attempt fails, or if the client has no mobile on record, the same notice is sent again by email. So it is when Meta took the message and reports later that it could not deliver it, for example to a number that is not on WhatsApp ([Meta's delivery reports](#metas-delivery-reports)).

## The templates to submit

Category **Utility**, language **English** (the sign-in code has [its own](#sign-in-codes-d-442)). The placeholders are filled in this order from the notice's values (`params` in `packages/core/src/schemas/notification-templates.ts`). If Meta approves a template under another name, the Super Admin changes its provider template ID in the admin console's Templates section (configuration `notification.templates`).

A template saved in the database wins over the one in code. A copy saved before D-244 has no WhatsApp version, so its notice stays on email: before switching a provider on, check in Templates that all three show one, and add it where it is missing.

| Name                  | Sent for                                                                | Values                                                | Wording to submit                                                                                                                                                                                     |
| --------------------- | ----------------------------------------------------------------------- | ----------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `ampm_chat_reply`     | AMPM replied in chat while the client's app was closed (`chat.message`) | 1 name, 2 who replied, 3 conversation subject, 4 link | Hi {{1}}, {{2}} from AMPM replied in your conversation "{{3}}". Open it here: {{4}} and reply when it suits you.                                                                                      |
| `ampm_account_paused` | The client's account was suspended (`client_account.suspended`)         | 1 name                                                | Hi {{1}}, your AMPM account has been paused, so you can't sign in to the app for now. Your saved hotels, enquiries and records are kept. Please contact your AMPM relationship manager to restore it. |
| `ampm_account_active` | The account was restored (`client_account.reinstated`)                  | 1 name                                                | Hi {{1}}, your AMPM account is active again. You can sign in to the app with a code we send you.                                                                                              |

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

Meta refuses a template whose text begins or ends with a value, so each one here ends in words.

## Switching WhatsApp on

1. In Meta's Business account, verify AMPM's business, add its WhatsApp number, and submit the templates above.
2. Under Business settings, System users, make a system user with the permissions `whatsapp_business_messaging` and `whatsapp_business_management` on that account, and create a token for it that does not end.
3. In AMPM, open Settings, Developer, Keys, WhatsApp, and paste the token and the **Phone number ID** (WhatsApp, API setup; it is not the phone number). AMPM asks Meta whether the two belong together before it saves them.
4. Register [Meta's delivery reports](#metas-delivery-reports) on the same card, before anybody relies on WhatsApp.
5. From then on a notice goes by WhatsApp to whoever agreed to it. While Meta has not approved a template, or refuses a message, the same notice goes by email.

## Meta's delivery reports

Meta often accepts a message and finds out later that it cannot deliver it. It then reports that to an address of AMPM's (D-439). Without the registration below nobody hears of it: the message stays marked as sent, and no email goes.

### Registering the address

1. In Meta's App Dashboard open the app that the token belongs to: **App settings, Basic**. Copy the **App secret**.
2. Think up a **verify token**: any word of your own, up to 100 characters and without spaces, that you use nowhere else.
3. In AMPM, open Settings, Developer, Keys, WhatsApp, and paste both. AMPM saves the two together or not at all, and tries the app secret with Meta first. The card then shows the address to give Meta, `https://app.ampmverse.com/_api/notifications/webhooks/whatsapp` on the live site.
4. At Meta, open **WhatsApp, Configuration** (in newer apps: Use cases, Customize, Configuration). Paste the address as the **Callback URL** and your word as the **Verify token**, and press **Verify and save**. Meta asks AMPM at once and says if the answer was wrong.
5. On the same page, under **Webhook fields**, subscribe to **messages**. The delivery reports come under that name; no other field is needed.
6. Put the app in **Live** mode: Meta holds some reports back from an app in development.

### What a report does

| Meta reports        | The message                                                                                                                                   |
| ------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| `delivered`, `read` | Marked delivered. A message to a guest shows as delivered in the wedding's list.                                                              |
| `failed`            | Marked failed, and the same notice goes by email where there is an address. Without one, a guest's message shows as failed: the number was refused. |
| `sent`, others      | Nothing: AMPM knows that it sent the message.                                                                                                 |

- **Only a signed report counts.** Meta signs each request with the app secret; anything else gets a 401 and is not stored.
- **A report that comes twice, late or out of order changes nothing:** each is stored once, and only a message that still stands at sent moves.
- **The words of the email.** AMPM keeps no copy of a message once it is sent (D-044). A WhatsApp message is the exception while reports are registered: its words stay on its record, sealed, until Meta reports on it, or for a day. A failure Meta reports later than that is recorded and no email goes, since what the message said may no longer hold. A guest's then shows as failed in the wedding's list, where the team can send it again.
- **Nothing personal is kept of a report:** no number, and not Meta's id for the message either, as the number can be read out of it. AMPM keeps a fingerprint of the id.

### What it does not do

- **A phone that is off or out of reach.** Meta goes on trying, for up to 30 days, and does not promise a report when it gives up. Such a message stays at sent, and no email goes.
- **What people write back** to AMPM's WhatsApp number comes to the same address. AMPM neither reads nor stores it, so the number needs somebody who looks at it, or a note on its profile that nobody does.

### Is it working?

Send a notice to a phone of your own that agreed to WhatsApp: it shows as delivered a moment after it arrives. If it stays at sent, look at Meta's App Dashboard under Webhooks for failed calls. A 401 there means that the app secret on the Developer page is not this app's.

## Another provider

The adapter in `whatsapp.adapter.ts` takes any transport, so another provider can take Meta's place (`whatsapp-cloud.transport.ts` is Meta's):

1. Write a `WhatsappTransport` for the provider (`apps/api/src/modules/admin/notification/whatsapp.adapter.ts` states what it must do). It sends a template message and throws `WhatsappProviderError` with `permanent: true` for a final no. Give it request-shape contract tests, as `sms-transports.contract.spec.ts` does for SMS.
2. Take in its delivery reports beside Meta's (`whatsapp-delivery-webhook.controller.ts`, `whatsapp-events.ts`): one stored report per message and status, applied by `WhatsappDeliveryService`.
3. Read its settings in `apps/api/src/env.ts`, give it its set of keys in `packages/core/src/schemas/provider-keys.ts`, and wire it for the `whatsapp` channel in `notification.module.ts`.
4. Try it against the provider's sandbox with AMPM's test number, then submit the templates above.
