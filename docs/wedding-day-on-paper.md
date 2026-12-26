# If AMPM is down on a wedding day

One page to print, for the Project Manager of every wedding. Slice 7b of [Phase 4](planning/phase-4-plan.md), decision D-431. It answers R16: what happens if AMPM's system is down.

**The rule: the wedding goes on from paper, and one person writes. AMPM is filled in afterwards.**

## The evening before each function

Print these from a computer, and put them in one folder with this page. Keep a second folder with the lead of the other shift.

| Paper                          | Where it is in AMPM                         | For                                    |
| ------------------------------ | ------------------------------------------- | -------------------------------------- |
| The run of show, per function  | Run of show, "Print"                        | Everyone who calls a cue               |
| Who is where, and when         | Roster, "Print"                             | The Project Manager                    |
| The drivers' list, for the day | Arrivals, "Print for drivers"               | Hospitality and every driver           |
| The rooming list               | Rooms, "Rooming list", per hotel            | Hospitality and the hotel's front desk |
| The programme                  | The family's Files page, "PDF"              | The family's own contact               |
| The numbers below, by hand     | People, Vendors and Places on the wedding   | Everyone on duty                       |

| Who                                       | Name | Number |
| ----------------------------------------- | ---- | ------ |
| Whoever runs this wedding                 |      |        |
| Who takes over from them                  |      |        |
| AMPM's technical contact on call          |      |        |
| The family's one contact                  |      |        |
| The hotel's banquet manager and front desk |      |        |
| Nearest hospital, and the police          |      | 112    |
| Each vendor's person on site              |      |        |

Everyone on duty opens AMPM once on their phone that evening, where there is a signal. From then on the phone app holds the wedding's functions, checks, run of show, shifts, incidents, guests to check in, arrivals and cars. It does not hold rooms, vendors' numbers, prices or approvals: those are on paper.

## When AMPM does not open

1. **Is it only you?** Try mobile data instead of the hotel's Wi-Fi. Ask one colleague to open it. If theirs opens, it is your network: carry on in the phone app, which keeps what you do and sends it later.
2. **It is down for everyone.** Call AMPM's technical contact, once. The Project Manager tells the team: "We are on paper from now." Nobody waits for it to come back.
3. **The phone app still works** for the pages it holds. Go on ticking checks and cues there. The updates wait on the phone, so nobody signs out or removes the app.
4. **A phone that shows nothing** uses the folder. Tick each cue on the printed run of show, and write the real time beside it.
5. **An incident** goes to the Project Manager by phone, then on paper: what happened, where, at what time, who has it. For fire, injury or anyone in danger, call 112 first.
6. **A guest at the desk** is let in and given their room from the rooming list. Put a tick and the time beside the name. Never keep somebody waiting for a system.
7. **Nothing is approved or paid on paper.** If the family wants a change that costs money, write it down with their name and the time, and say that AMPM confirms it.
8. **Never photograph the folder or send its lists in a chat group.** They hold guests' names, numbers and rooms.

## When it is back

1. The Project Manager says so. Everyone opens the app where there is a signal and waits until it says that nothing is left to send.
2. Whoever kept the paper puts in what only the paper has: cues, incidents with the time they really happened, check-ins, rooms.
3. The Project Manager looks at the list of clashes, and at the open incidents.
4. After the last function, every printed list of guests is shredded, by the Project Manager and nobody else.
5. Tell AMPM's technical contact how long it was down and what was missing on paper, so that this page gets better.

## For AMPM's technical contact

While a wedding is live, `deploy/redeploy-prod.sh` and `deploy/deploy-web.sh` refuse an update. If an update before the wedding caused this, go back first and look for the reason later: `bash deploy/roll-back-prod.sh`, on the box ([production-setup.md](../deploy/app-ampmverse/production-setup.md), "Rolling back a release by hand"). Otherwise follow [incident.md](../infra/runbooks/incident.md).
