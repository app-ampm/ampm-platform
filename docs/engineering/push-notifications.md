# Push notifications (D-245)

How a notice reaches a phone, and what is needed to switch it on. The API side is built (slice 8c-1). The app side, which asks for permission and registers the phone, is slice 8c-2.

## How it works

1. The app asks `GET /me/push-device`. While `available` is false it never asks the person for permission: iPhones show the system prompt once, so it must not be spent before a push can arrive.
2. Once the person allows notifications, the app sends the token Expo gave it to `PUT /me/push-device`. The API ties it to the session of the request.
3. Any in-app notice whose template has a push wording also goes to the person's phones. `NotificationService.queue` does this, so a sender only queues its in-app notice. The chat notice, which has no in-app version, queues its push itself.
4. The API sends through Expo's push service, which hands the push to Apple or Google. Fifteen minutes later the worker reads Expo's receipts and forgets phones that are gone.

A push is an extra. It repeats a notice that has already gone to the inbox or by email, so a failed push is never replaced by another message, and a person can switch it off for any topic, including the mandatory plan topic.

## What is pushed

| Who | Topics |
|---|---|
| Clients and demo prospects | Your plan, Hotel requests, Messages from AMPM, Agreements |
| The team | Hotel enquiries, Leads and demos |

The team's other topics (client plans, booking milestones, hotel data, system alerts) stay in the app and email. To push one, add `push` to its channels in `packages/core/src/notification/topics.ts` and a wording for each of its events in `packages/core/src/schemas/push-templates.ts`; a test fails if either is missing.

**Wording rule.** A push shows on a locked phone and passes through Expo, Apple and Google. It says what happened and never whom or what about: no name, hotel, amount or placeholder. A test holds the wordings in code to this; keep to it when editing one in the admin console's Templates section. Switching a template's push off there does not stop it, as the wording in code then applies; to stop a push for everyone, take `push` off its topic.

## When a phone stops hearing

- The person signs out on it, or turns notifications off in the app: that phone.
- Their sessions are revoked (role change, password reset, suspension, demo ended): every phone of theirs. The app registers again at the next sign-in.
- Someone else registers on the phone: it moves to them.
- Expo reports the app removed.

A session that only runs out (12 hours idle for the team) does not stop pushes: the team would otherwise miss every overnight enquiry. The push says nothing private, and the app asks for sign-in before showing anything.

## Switching it on

Real pushes need accounts in AMPM's own name. Never use the Expo account signed in on the development Mac; it belongs to another business.

1. Create AMPM's Expo account and its project, and put the project's id in the app's configuration (slice 8c-2).
2. Give that project AMPM's Apple push key (APNs) and Google's Firebase key (FCM v1).
3. Turn on enhanced push security in the Expo account and create an access token. Without it, anyone holding a phone's token could push to it.
4. Set `PUSH_PROVIDER=expo` and `EXPO_ACCESS_TOKEN` for both the API and the worker. The API refuses to start with the first and not the second.
5. Build and install the app again. `expo-notifications` is native code, so an older build cannot receive a push.
6. Turn notifications on on a real phone, send a test notice, and check that it opens the right screen.

Leaving `PUSH_PROVIDER` unset, as production is today, sends none and hides every push switch.

## If pushes stop

Look in the worker's log for `notification.push_receipt_failed`. Its `code` is Expo's: `InvalidCredentials` means the Apple or Google key was revoked or replaced, and `MismatchSenderId` means the Android build and the Firebase key belong to different projects. `notification.send_failed` with channel `push` means Expo refused the request itself, for example because the access token was revoked.
