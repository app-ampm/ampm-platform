# Push notifications (D-245, D-246)

How a notice reaches a phone, and what is needed to switch it on. The API side is slice 8c-1 and the app side slice 8c-2; both are built, and both stay off until the steps under [Switching it on](#switching-it-on) are done.

## How it works

1. The app asks `GET /me/push-device`. While `available` is false it never asks the person for permission: iPhones show the system prompt once, so it must not be spent before a push can arrive.
2. Once the person allows notifications, the app sends the token Expo gave it to `PUT /me/push-device`. The API ties it to the session of the request.
3. Any in-app notice whose template has a push wording also goes to the person's phones. `NotificationService.queue` does this, so a sender only queues its in-app notice. The chat notice, which has no in-app version, queues its push itself.
4. The API sends through Expo's push service, which hands the push to Apple or Google. Fifteen minutes later the worker reads Expo's receipts and forgets phones that are gone.

A push is an extra. It repeats a notice that has already gone to the inbox or by email, so a failed push is never replaced by another message, and a person can switch it off for any topic, including the mandatory plan topic.

## In the app

Everything is in `apps/mobile/src/features/notifications/push/`, on top of `src/lib/push/push-phone`, which is the only code that touches `expo-notifications`. The web version of that file says no to everything, so nothing shows in a browser.

- **The offer.** A card on the client's, the demo prospect's and the team's home, and on the client's inbox, says what the person would hear about. Only Turn on brings up the phone's own prompt. Not now puts the card away on that phone for that person. The renewal and payment page leaves it out.
- **Changing your mind.** Notification preferences has a card for the phone in hand: turn it on or off, or open the phone's settings when those refuse.
- **Registering.** The answer is kept on the phone, per person. For someone who said yes, the app registers again at each start and each sign-in, because Expo can issue a new token and signing out makes AMPM forget the phone.
- **Opening.** A tapped push opens the request, proposal, conversation, enquiry or lead it is about, from a closed app too. If the session has run out, it opens after sign-in. `push-href.ts` maps each push to a screen; a new pushed template needs an entry there, or in `notices.format.ts` for clients.
- **While the app is open** a push goes to the phone's notification list without a banner or sound.

## What is pushed

| Who | Topics |
|---|---|
| Clients and demo prospects | Your plan, Hotel requests, Messages from AMPM, Agreements |
| The team | Hotel enquiries, Leads and demos |

The team's other topics (client plans, booking milestones, hotel data, system alerts) stay in the app and email. To push one, add `push` to its channels in `packages/core/src/notification/topics.ts` and a wording for each of its events in `packages/core/src/schemas/push-templates.ts`; a test fails if either is missing.

**Wording rule.** A push shows on a locked phone and passes through Expo, Apple and Google. It says what happened and never whom or what about: no name, hotel, amount or placeholder. A test holds the wordings in code to this; keep to it when editing one in the admin console's Templates section. Switching a template's push off there does not stop it, as the wording in code then applies; to stop a push for everyone, take `push` off its topic.

## When a phone stops hearing

- The person signs out on it, or turns notifications off in the app: that phone. Signing out also switches pushes off on the phone itself and clears the ones showing, which works with no signal, so the next person never sees them.
- Their sessions are revoked (role change, password reset, suspension, demo ended): every phone of theirs. The app registers again at the next sign-in.
- Someone else registers on the phone: it moves to them.
- Expo reports the app removed.

A session that only runs out (12 hours idle for the team) does not stop pushes: the team would otherwise miss every overnight enquiry. The push says nothing private, and the app asks for sign-in before showing anything.

## Switching it on

Real pushes need accounts in AMPM's own name. Never use the Expo account signed in on the development Mac; it belongs to another business.

1. Done on 21 December 2026: AMPM's Expo project is `@appampms-team/ampm`, and its id is in `apps/mobile/app.json` under `extra.eas.projectId`. It is an identifier, not a secret. The app still offers nothing until step 5, because the API answers that push is not available.
2. Give that project AMPM's Apple push key (APNs) and Google's Firebase key (FCM v1).
3. Done on 21 December 2026: Android's status-bar icon is the logo's ring, line and star, white on transparent, 96 by 96 (`apps/mobile/assets/images/notification-icon.png`, set beside `defaultChannel` in `apps/mobile/app.config.ts`).
4. Turn on enhanced push security in the Expo account and create an access token. Without it, anyone holding a phone's token could push to it.
5. Paste the token under Settings, Developer, Keys, Phone apps, and turn on its switch for notifications (D-436). Or set `PUSH_PROVIDER=expo` and `EXPO_ACCESS_TOKEN` for both the API and the worker; the API refuses to start with the first and not the second. The token alone, with the switch off, lets the Developer page send app updates and no pushes. App updates can have a token of their own, kept on the server and never by the API ([`production-setup.md`](../../deploy/app-ampmverse/production-setup.md), "To the phones"); this one then needs no right to publish.
6. Build and install the app again. `expo-notifications` is native code, so an older build cannot receive a push.
7. On a real iPhone and a real Android phone: turn notifications on, send a test notice, and check that it arrives, opens the right screen from a closed app, and stops after signing out in airplane mode.

Leaving both unset, as production is today, sends none and hides every push switch.

## If pushes stop

Look in the worker's log for `notification.push_receipt_failed`. Its `code` is Expo's: `InvalidCredentials` means the Apple or Google key was revoked or replaced, and `MismatchSenderId` means the Android build and the Firebase key belong to different projects. `notification.send_failed` with channel `push` means Expo refused the request itself, for example because the access token was revoked.
