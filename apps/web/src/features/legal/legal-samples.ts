import { BACKUP_KEPT_DAYS, parseLegalBody, type LegalBlock } from "@ampm/core";

/**
 * Sample wording for the privacy notice and the terms, shown under a line saying it is a sample until the
 * Super Admin publishes AMPM's own (D-242, D-253). It describes what the platform does today, for counsel
 * to start from; it is not legal advice. In the admin editor's format, so it can be pasted there.
 */
const PRIVACY = `
## Who this covers
This notice is about the personal details AMPM holds of people who send an enquiry, take the demo or hold a client account.

## What we collect
- Your name, mobile number and email address.
- What you tell us about your wedding: names, preferred places, dates, guest numbers and budget.
- What you do with us: saved hotels, requests, proposals, comments, messages and agreements.
- Your payments: the amount, date, status and reference. Card and UPI details go to our payment provider, not to AMPM.
- Sign-in records: the time, the kind of device and the network address, to keep accounts safe.

## Why we use it
- To answer your enquiry and show you suitable hotels.
- To ask hotels about dates, rooms and prices for you.
- To run your account, your subscription and your payments.
- To send you notices about your requests, plan and account.
- To protect accounts and meet our legal duties.
We send marketing only if you agreed to it.

## Who sees it
- The AMPM team members who need it for their work.
- Hotels you ask us to contact, who are told what they need to answer.
- Companies that provide a service to us: hosting, email, text messages, payments and protection against automated abuse. Some of them may handle details outside India.
We do not sell personal details.

## How long we keep it
The platform and its database are hosted in India. We keep details while your enquiry or account is active, and afterwards only as long as our records and the law need. AMPM reviews and approves each deletion. What we delete can stay in our backups for up to ${BACKUP_KEPT_DAYS} days more, and then goes from there too.

## Your choices
You can ask to see, correct or delete your details, or take back a consent you gave. You can change most notices under Notifications in the app. To ask anything about this notice, write to us from the Contact page.

## Changes
When this notice changes, the new version appears here with its date, and the app asks you to accept it.
`;

const TERMS = `
## Using AMPM
AMPM helps you find and book hotels for a wedding. These terms apply when you use this website, the demo or a client account.

## Your account
- Sign in with your own mobile number or email, and do not share your sign-in codes.
- Give us correct details, and tell us when they change.
- Tell us at once if you think someone else has used your account.

## The demo
The demo shows a small number of hotels with indicative prices, so you can see how AMPM works. We may end it at any time.

## Hotel discovery subscription
- The price, what it includes and how long it runs are shown before you pay.
- It starts when your payment is confirmed, and it does not renew by itself.
- When it ends, you can still see your saved hotels and existing requests. Renewing opens the rest again.
- It is not refundable. The Refunds page says more.

## Prices and availability
Hotel prices on AMPM are indicative. They are not an offer, and they can change. A price or a date is firm only once the hotel confirms it in writing.

## Requests, proposals and bookings
AMPM asks hotels on your behalf and shares what they answer as a proposal. Accepting a proposal asks AMPM to arrange the booking. The booking itself is made under the hotel's own contract, which you sign, and the hotel is responsible for the services it provides.

## Other services
Wedding management and other services follow the separate agreement you accept for them.

## Fair use
Do not misuse the platform, copy its hotel information for resale, or try to reach another person's account. We may pause an account that does.

## The law
These terms follow the laws of India.

## Changes
When these terms change, the new version appears here with its date, and the app asks you to accept it.
`;

export const LEGAL_SAMPLES: Readonly<Record<"privacy" | "terms", readonly LegalBlock[]>> = {
  privacy: parseLegalBody(PRIVACY),
  terms: parseLegalBody(TERMS),
};
