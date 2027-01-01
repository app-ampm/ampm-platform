# Dusk: where the product differs from the designs

What the 329 boards show and the product does not, step by step, as built on 1 January 2027 (branch `feat/dusk`). Three reasons cover almost all of it: AMPM keeps no such data, a decision is still open, or the board drops something that works today. Nothing was made up to fill a gap, and no button does nothing.

To have one of these built, name the line. Those marked **needs the server** are more than a change of look.

## Waits for a decision

- **Contract, deposit and room list (step 17):** nothing built. Open question 1: does the family sign with and pay the hotel, or AMPM?
- **"One yes is enough" (D-479, confirmed by the developer on 1 January 2027):** shown only where the server says that one answer decides, since AMPM can still ask for two on a kind of record.
- **Sample photographs (D-478):** decided on 1 January 2027: they go live as they are until AMPM has its own. They stay out of git (D-482).

## The client (steps 3 to 6)

- Comparing hotels has six lines fewer. **Needs the server.** "Holds all 260 guests" stands in place of "Best fit for you", and a search is in the order of names.
- Enquiry: no deposit or balance, no amounts to pay, no page to read a contract on, no "to the hotel", no reply time. Asking for changes stays a pop-up.
- The wedding: functions by day in place of a drawn floor plan of real venues. Guests "so far" are shown as AMPM's estimate. No Jain count, no message text in the list, no time on each message.
- A line of the budget has no "What's in it": AMPM keeps one amount for each line, not its parts. **Needs the server.**
- Notifications has no switches beside the list: they have a page of their own ("Tell me about"), by kind and by the way each is sent.
- Payments: no Copy buttons, and no promise that bank details never change.
- The menu keeps Requests and Messages beside Wedding. It stays where it is while the page moves under it, so a photograph begins under it, where the boards run the photograph behind it.
- On a phone the couple's names stand at 42, where the board has 50: two long names would not fit beside the days to go.

## The team (steps 7 to 13)

- **Home, calendar, chats:** today's wedding card, "New lead" and up to seven figures stay. No progress for each function, no days to go beside a chat.
- **Leads and clients:** no dragging, no "With us for", "Looked after by" or "Last seen". **Needs the server.**
- **Hotels:** no "Changed by", no "Seen by", no conversation on a hotel's form. "Enquiries" is called "Hotel requests", and "Destinations" is "Places".
- **A wedding:** its pages stay in the list at the left, not as tabs. One "Remind them" for the whole wedding, as the server sends one reminder a day.
- **Guests:** no "Opened, no answer", no table of households on the send page. More than four functions are said in words.
- **Rooms and travel:** "Back at 14:45" on each trip in place of a timeline by hours. No "Welcome bag given" or "ID seen".
- **Tasks:** the run of show is a page of its own in the wedding, not the right half of Tasks.
- **Money:** what was paid in each category is not kept, so the plan shows what is approved only. No In and Out totals on the ledger. **Needs the server.**
- **Closing:** the final account says "Invoiced, not paid" until everything agreed is on an invoice, and only then "Still to come": what is owed is counted on the invoices.
- **Vendors:** no "See it as the family" on an option, no 30-day rule on signing.
- **The wedding days:** no kitchen plates, no "32 here, 8 to come". "Report an incident" stands under the open ones.
- **Settings:** no "Used 41 times", no "Send me a test", no search in the history.

## The website (step 14)

- "Our Work" and "Insights" are built and show by themselves once there is something real in them.
- The enquiry asks no service or budget, and offers no time to book. No reply time is promised.
- About has no portraits and names nobody. A place's page has no "Why families choose it", as nobody has written it.
- The small line over the home page's title is ivory where the board has gold: gold could not be read on the photograph.

## The guests' reply (step 15)

- "The bride's family invites you" has no approved Hindi, so today's words stay: "शुभ विवाह" and "The families invite you to …". The same is true of about ten smaller lines.
- One field for the code in place of six boxes. The words of every consent are unchanged.

## The hotel's form (step 16)

- No "One thing to check", no tables in the drawing of a venue, and no counts such as "Four types, 80 in all".
- New words on the form's overview and beside its venues, in `overview-copy.ts` and `sections-copy.ts`. Two differ from the board, as the developer asked on 1 January 2027: "You can stop and carry on later" stands where the board says "It takes about 20 minutes" (the welcome page no longer says it either: nobody has timed it), and "Who sees this?" also says that anyone with the link can see what has been entered, as the privacy notice does.

## Not tried

A real phone, Safari, a screen reader, and real uploads on the hotel's form. In a phone-width window with text at twice its size, a few narrow rows still run over in the portal.
