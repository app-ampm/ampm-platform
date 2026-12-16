# Abuse of the hotel form, and the kill switch (HF-G13)

The form is public: anyone with a link can ask for codes, save answers and send files. Its defences hold without anyone acting (Turnstile, the limits below, the SMS cap), so most abuse needs only a look and a reissued link. The kill switch is for when it does not.

## The kill switch

The form's mode is configuration `hotel_form.policy`, read past the cache on every request, so a change acts at once:

| Mode        | Effect                                                                                                                                                                                |
| ----------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `off`       | Every `/hotel-form` API route answers 404 before reading a body, so the page shows "This link isn't active". No form email goes out, reminders included. Sessions are kept, not ended |
| `test_only` | Only requests created as test requests work; every real request's link answers 404                                                                                                    |
| `on`        | Every live request works                                                                                                                                                              |

**Switch it.** A Super Admin, in the admin console: Configuration, "Hotel information form", Edit, Mode. Save, then check from any machine:

```bash
curl -s -o /dev/null -w '%{http_code}\n' -X POST -H 'content-type: application/json' -d '{}' https://app.ampmverse.com/_api/hotel-form/open
```

`404` means the form is off. While the form is on, the same request gets `400`: the API read the body and refused it.

**Without the app** (when no Super Admin can sign in), from the box:

```bash
docker exec -i ampm-postgres-1 sh -c 'psql -U "$POSTGRES_USER" -d "$POSTGRES_DB"' <<'SQL'
UPDATE configurations SET value_json = jsonb_set(value_json, '{mode}', '"off"') WHERE config_key = 'hotel_form.policy';
SELECT value_json->>'mode' AS mode FROM configurations WHERE config_key = 'hotel_form.policy';
SQL
```

This bypasses the configuration's audit trail. Record who did it and why in the vault the same day, and set it again through the app once a Super Admin can sign in, so the change is audited.

**Switching back on** needs nothing else: sessions that were open come back, and links that have not expired work again. A request that expired while the form was off stays expired; reissue it if the hotel still needs it.

## What holds without anyone acting

| Limit                       | Value                                                                                                                                    |
| --------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| Code requests per network   | 10 a minute, 60 a day                                                                                                                    |
| Code requests per mobile    | one every 30 seconds, 5 an hour, 10 a day                                                                                                |
| Code requests per request   | 20 an hour, 50 a day                                                                                                                     |
| Wrong codes                 | three burned codes lock that mobile on that link for an hour                                                                             |
| People per request          | 10 (`maxPeople` in the policy)                                                                                                           |
| Section saves               | 30 a minute per session, 600 an hour per request                                                                                         |
| Corrections                 | 5 a day per request                                                                                                                      |
| SMS (once SMS codes are on) | 300 a day across every request (`smsDailyCap`); past it codes fail with 503, and the Super Admins and the Hotel team are told once a day |

Every limit fails closed: if Redis cannot count, the form answers 503 and issues no code, rather than running uncounted. Sign-out alone stays open. Each hotel's office network gets its own allowance: the API counts each client's real address and ignores a spoofed `X-Forwarded-For` (`check-client-ip.sh` answered `match` on 16 Dec 2026).

## Spotting abuse

The Prometheus alert for a code request spike does not run on this box yet ([README](README.md#signals-on-this-box)). Look at the codes asked for in the last day, by request:

```bash
docker exec -i ampm-postgres-1 sh -c 'psql -U "$POSTGRES_USER" -d "$POSTGRES_DB"' <<'SQL'
BEGIN READ ONLY;
SELECT r.reference, r.status, r.is_test, count(*) AS codes
FROM hotel_info_request_events e JOIN hotel_info_requests r ON r.id = e.request_id
WHERE e.event_type = 'code_requested' AND e.occurred_at > now() - interval '24 hours'
GROUP BY 1, 2, 3 ORDER BY codes DESC LIMIT 10;
ROLLBACK;
SQL
docker logs --since 24h ampm-api-1 2>&1 | grep -oE '"(bot_check\.(rejected|refused)|hotel_form\.limits_unavailable)"' | sort | uniq -c
```

Signs to act on:

- One request far above the others, or a request the hotel says it has not used: its link is out.
- Many people on one request with names or designations the hotel does not recognise (the review screen's "People" card once the request is submitted; before that, the `person_verified` events in the request's history).
- Many `bot_check.rejected` lines: a script is trying the form without passing Turnstile. The bot check is holding, so no action is needed unless it continues for hours.
- `hotel_form.limits_unavailable`: Redis is down and the form is refusing work. Restart Redis (`docker compose … up -d redis` from `~/ampm-prod`) before anything else.

## Acting on it

From the smallest step to the largest:

1. **Remove one person** from a submitted request (the review screen's "People" card, "Remove"). Their sessions end and their mobile cannot join again. In on-screen code mode they can come back with another mobile, so reissue if they do. While a request is still being filled in, the app offers no "Remove": reissue instead.
2. **Reissue the request's link** ([link support](hotel-form-links.md#reissue)). The old link stops and every session on it ends. Send the new link to the hotel's known contact by a channel you trust, never in reply to the message that raised the problem.
3. **Revoke the request** ("Revoke", with a reason; offered while it is open or awaiting changes) when the hotel no longer needs it, or when it is not clear who the hotel is.
4. **Switch the form off** (above) when many requests are hit at once, when the cause is unknown, or for any suspected breach ([breach.md](breach.md)).

Nothing from the form reaches the catalogue without a reviewer's merge, so planted answers are caught at review. Treat a contact-channel change (an email or mobile for bookings or payments) as an identity decision: confirm it with the hotel out of band before you merge it.

## Afterwards

Write a dated note in the vault: what was seen, the request references, the steps taken and when the form went back on. No names, mobiles or addresses in the note.
