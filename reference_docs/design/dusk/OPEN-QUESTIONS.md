# Open questions

Amardeep will confirm these later. **Don't settle them in the code.** Build round them as each one says, and leave the note in the pull request.

## 1. Who does the family sign with and pay: the hotel, or AMPM?

The boards ABooking, AContract, ADeposit and ABooked are drawn as if it's the hotel.

- **Build now (step 5):** the booking steps with their days and whose each one is. The API has them.
- **Don't build yet (step 17):** the contract and deposit pages.
- **Keep off:** `consultancy.milestone_amounts_visible`. With it off, the API sends no amounts to a client, and the page shows none.
- **Don't write** "to the hotel" or "to AMPM" beside an amount or a contract. Say "Sign the contract" and "Pay the deposit".

## 2. How long are guests' papers kept?

The app has 30 days for ID papers and 12 months for guest details. A lawyer still has to confirm both.

- Read the numbers from the configuration, as the guest page does today.
- Don't add a promise in words anywhere else.

## 3. When must a vendor have signed?

Drawn as 30 days before the first day. AMPM still has to confirm it.

- Read the number from the configuration if it has one. If it doesn't, show the date the contract is due and no rule.

## Facts still missing

The boards have these in [square brackets]. Never show a bracket to anybody, and never invent what belongs in it. Leave the line out until the fact is there.

| Missing | Boards |
|---|---|
| AMPM's phone number, WhatsApp number and office address | Every website page, help, payment and "link stopped" pages |
| How soon AMPM answers | AAsk, AsContact, AsThanks, ARsvpGone, ARsvpHeld, ARsvpNewLink, ARsvpSent |
| Bank details for a transfer: account name, number, IFSC, branch | ADeposit, APayment |
| The line about taxes on the plan's price | APlans, AsAccess |
| Fees for negotiation and visits | APlan, APlansAdm, AAgreement |
| The names and words of the About page | AsAbout |
| One real wedding with the family's permission | AsWork, AsCase |
| Three articles and who wrote them | AsInsights, AsArticle |
| The legal texts and their date | AsLegal: the API already has the texts |

## Photographs

Every photograph on the boards is a stand-in, cut from the reference pictures that came with the brief. They are too small to go live, and nobody has checked the right to use them.

- They may be used while building, on your own computer only. The repository is public, so `.gitignore` keeps `screens/` out of it.
- **They must not reach the live website or the shops' app pages.** Step 14 puts a check in the way.
- A hotel without a cleared photograph shows a plain panel with its name, not a stand-in.
- DESIGN.md, section 5, has the sizes to ask a photographer for.

## Tablets

There are no separate tablet boards. From 768 to 1023 use the phone's order with the desk's spacing, in two columns where cards allow it, and look at each page at 768 before calling it done.
