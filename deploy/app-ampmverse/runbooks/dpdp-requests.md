# Requests from data principals (DPDP, HF-G13)

Under the Digital Personal Data Protection Act 2023, a person whose data AMPM holds may ask to see it, correct it or erase it, may withdraw consent as easily as they gave it, and may raise a grievance. This runbook covers the hotel information form's people, for whom AMPM has a tool:

- **contributors**, who filled in a hotel's form;
- **named contacts**, whom a contributor named and a reviewer adopted.

Staff, clients, leads and guests have no tool yet (see the end).

**Counsel confirms (HF-G2)** the lawful basis for named contacts, the response periods, and the wording of replies. Until counsel confirms, work to this default: acknowledge within 2 working days, and complete within 30 days. The DPDP Rules 2025 allow at most 90 days for a grievance.

## How requests arrive

- **On the form itself.** A signed-in contributor can withdraw the photo permission (7.5), withdraw every consent, and ask for their details to be removed, from the status page. Each is recorded at once, no staff action needed for the withdrawal itself; see "Withdrawals from the form" below.
- **By email.** Replies to the form's emails go to the reply-to address in the configuration ("Reply-to address" in "Hotel information form"). **It is blank today, so replies go nowhere.** A Super Admin sets it to a monitored AMPM inbox before real hotels get links (HF-G9). The same applies to "Help contact", which the form shows to a hotel that needs help.
- **By phone, or through the hotel.** Write the request down with the date, then handle it as below.

Keep a register in the vault, one line per request: date received, kind, the request reference, the date completed, and the outcome. No names, mobiles or email addresses in the register.

## Confirm who is asking

Never send data, or change it, for someone whose identity is not settled:

- a reply from the email address the person used on the form, or that AMPM sent to, is enough;
- a call is returned on the mobile number held for them, or through the hotel's known office number;
- a request to send data to a new address or number is confirmed through one of the above first.

## Access: "What do you hold about me?"

1. Admin console, "Contributors" (Super Admin). Search by name (two letters or more) or mobile (four digits or more).
2. Open the person, then "Export everything held". The export holds what AMPM keeps about them on the request, their consents and any withdrawal included.
3. Send it to the confirmed address. Do not keep a copy outside AMPM: delete the downloaded file once sent.

The export is audited. For a named contact, the data is the contact on the hotel record (name, role, email, phone): send what the hotel record shows.

## Correction

- **Contributor:** in "Contributors", open the person, "Correct details": name, designation or mobile. The correction is audited.
- **Named contact:** edit the contact on the hotel record's "Rooms, venues & contacts" tab.

## Erasure: "Remove my details"

- **Contributor:** in "Contributors", export first if they asked for a copy, then "Mask contributor" with a reason (for example "asked by email on 3 Jan"). Masking:
  - clears their name, designation and mobile everywhere AMPM keeps them;
  - clears the addresses, browser details and claimed details on their codes and consents;
  - replaces their correction messages with "[masked]" and takes them out of the request's change log;
  - ends their sessions and takes them off the request.

  It cannot be undone. It does not reach the append-only audit log, where their code requests' IP addresses stay (`audit_events.ip_address`). Tell the person so if they ask exactly what was removed. What they typed into the hotel's form stays, as the hotel's answers: if that includes their own name or number (as a hotel contact, say), remove it from the hotel record too.

- **Named contact:** remove the contact from the hotel record ("Rooms, venues & contacts" tab, "Remove"). If the same person also filled in the form, mask them as a contributor too.

## Withdrawals from the form

The Super Admins get an in-app notice, without detail, and the next daily digest counts "consent withdrawals or removal requests". The request's history says which:

| History line                                        | Do                                                                                                                                                                             |
| --------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| "A person withdrew the display authorisation (7.5)" | See "Photo permission" below. The line ends "N photos taken out of client view" when a merge had shown some                                                                    |
| "A person withdrew all their consents"              | Nothing more is written as them, and their sessions have ended. Their 7.5 goes too: act on any photos the line counts, as below. No other action unless they asked for removal |
| "A person asked for their details to be removed"    | Erasure, as above, within the response period. There is no queue for these: the history line and the notice are the record                                                     |

**Photo permission (7.5).** A withdrawn Yes is enforced by the app:

- **Before the merge,** the review's chip reads "Photos: permission withdrawn", and the merge keeps every photo the Yes covered internal: "Show to clients" is refused for them.
- **After the merge,** each photo that was shown to clients only because of that Yes goes back to "Consent needed" under "Rights" at once, which takes it out of every client view. Its "Who can see it" is left as it was. On the hotel record's gallery, open each such photo and set "Who can see it" to "Internal only", or show it again only once the hotel gives fresh consent and its rights are set to match. The photo's audit records the change.

A photo that another submitter's Yes still covers, or whose rights staff set some other way, is left as it is.

## Objections from named contacts

A named contact's notice email ends "If you object, reply to this email and AMPM will remove your details". The reply reaches the reply-to inbox (once set, above). On an objection, remove the contact from the hotel record, reply to confirm, and note it in the register.

## Everyone else

Staff, clients, leads and guests have no data-principal tool yet: the architecture plans "support tooling with Super Admin action and audit" (T-9). Until it exists, the developer handles such a request through the admin console where it can, and through the database only with a Super Admin's written approval, an audit note in the vault, and a dump taken first.
