# Paying for a plan in the phone apps

A client pays for a plan inside the iPhone and Android apps with Razorpay, as they do in the browser (decision D-257, 21 December 2026). This page says how it works, what was checked, and what is left before the apps go to the stores.

## How it works

1. The client taps Pay. The API creates the Razorpay order (`POST /crm/portal/subscriptions`), the same call the browser makes.
2. The app opens Razorpay's own checkout screen for that order: card, UPI, net banking. Card details never reach AMPM.
3. The app sends the signed result to `POST /crm/portal/verify-payment`. The API checks the signature and opens the plan. Razorpay's webhook does the same if the app's message is lost.
4. If the client closes the screen, the plan stays at "Payment pending" with Resume payment. The app then reads the plan again, because a UPI payment can be approved after the screen is closed.

| File in `apps/mobile/src/features/portal/` | What it does |
| --- | --- |
| `razorpay-checkout.ts` | The phone apps: Razorpay's kit, `react-native-razorpay` |
| `razorpay-checkout.web.ts` | The browser: Razorpay's hosted page |
| `razorpay-checkout.payload.ts` | What both send, and how both read the result |
| `use-plan-purchase.ts` | The purchase itself, the same for both |

## Traps

- **The two phones number results the opposite way round.** Closing the screen is code 2 on iOS and code 0 on Android; code 2 on Android and code 0 on iOS mean a failure. Seen on both kits' own output or in Razorpay's documents, and covered by `razorpay-checkout.test.ts`.
- **It needs AMPM's own build.** Expo Go does not contain the kit, so the app loads it only when a client pays. In Expo Go, Pay answers "The payment did not go through".
- **iOS asks before it looks for other apps.** `LSApplicationQueriesSchemes` in `app.json` lists the UPI apps Razorpay supports. An app missing from the list is not offered as a button; compare it with Razorpay's list at each release.
- **The kit's own libraries are not pinned.** `react-native-razorpay` 3.0.0 asks for the latest `standard-core` on Android and the latest `razorpay-pod` on iOS, so two builds can differ. The first builds used 1.7.23 and 1.5.9. Make one test payment on each store build before it is submitted.
- **Android's NFC permission comes with the kit.** It is granted at install, without a question to the client.

## Checked on 21 December 2026

On the iPhone 17 Pro Max simulator (iOS 26.5) and the Pixel 7 emulator (Android 14), against a local API with a made-up key: both apps build, Razorpay's screen opens from Pay and from Resume payment, closing it does not crash the app, and the plan stays payable. **A completed payment has not been tried in the apps:** it needs AMPM's Razorpay test key.

## Before the stores

- [ ] A test payment by card and by UPI on a real iPhone and a real Android phone.
- [ ] **Google Play:** a plan that opens features inside the app must offer Google's own billing. In India, Razorpay may stand beside it ([Google's page for India](https://support.google.com/googleplay/android-developer/answer/13306652)): AMPM enrols in the Play Console, certifies PCI DSS compliance, adds the choice screen and reports each payment. Google's fee is then 4 points lower.
- [ ] **Apple:** guideline [3.1.1](https://developer.apple.com/app-store/review/guidelines/#in-app-purchase) asks for in-app purchase when a payment unlocks features inside an app, and no exception for India was found. Choose before the first submission: add Apple's billing, or submit with Razorpay and argue that the plan pays for a service used outside the app (3.1.3(e)). Apple may refuse the second.
