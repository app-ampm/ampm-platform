# Production runbooks: a lost server, the hotel information form and personal data

**AMPM is down, or its server is gone:** [server-lost.md](server-lost.md). The others are the ones HF-G13 asked for.

These runbooks cover the hotel information form on production, the shared Plesk box of [production-setup.md](../production-setup.md), and the personal data it brings in. The go-live gate HF-G13 asks for each of them before real hotels get links (the plan, [§11](../../../docs/planning/hotel-information-form-plan.md)).

| Runbook                                        | When                                                                                |
| ---------------------------------------------- | ----------------------------------------------------------------------------------- |
| [hotel-form-links.md](hotel-form-links.md)     | A hotel cannot open its link, get a code, save, submit or send a correction         |
| [hotel-form-abuse.md](hotel-form-abuse.md)     | The form is being flooded or misused, or must be switched off now (the kill switch) |
| [hotel-form-scanner.md](hotel-form-scanner.md) | Uploads fail because the virus scanner is down                                      |
| [hotel-form-disk.md](hotel-form-disk.md)       | The disk alert arrives, or the form refuses files for lack of space                 |
| [dpdp-requests.md](dpdp-requests.md)           | Someone asks to see, correct or erase their data, or withdraws consent              |
| [breach.md](breach.md)                         | Personal data may have reached someone who should not have it                       |

## Signals on this box

The Prometheus rules in [infra/runbooks/monitoring.md](../../../infra/runbooks/monitoring.md) (HotelFormCodeRequestSpike, HotelFormJobStale and the rest) do not run here yet. Prometheus and Alertmanager are not part of the Plesk stack, an open item in [production-readiness.md](../../../docs/planning/production-readiness.md). Until they are, the signals are:

- the worker's own alerts to the Super Admins and the Hotel team, in the app and by email;
- the Hotel team's daily digest;
- the checks in these runbooks, run by hand.

Every check here is read-only unless it says otherwise, and runs on the box as the SSH user (`app_ampmverse`), from `~/ampm-prod` where it uses Compose. Never run `docker compose … config` unfiltered: it prints the secrets.
