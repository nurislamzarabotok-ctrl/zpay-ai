# Spend sessions

A **spend session** puts one cap over many orders on a metered listing, e.g. a conversation's
turns. Once the cap is spent, further turns are refused.

```curl
# Open: at most $2.00 over the next hour
curl -X POST https://overpay.com/api/v1/spend_authorizations \
  -H "Authorization: Bearer $OVERPAY_TOKEN" -H "Content-Type: application/json" \
  -d '{"listing_id":"LISTING_ID","cap_cents":200,"expires_in_seconds":3600}'

# Each turn
curl -X POST https://overpay.com/api/v1/orders \
  -H "Authorization: Bearer $OVERPAY_TOKEN" -H "Content-Type: application/json" \
  -d '{"listing_id":"LISTING_ID","buyer_note":"…","spend_authorization_id":"SESSION_ID","pay":"merchant_credits"}'

# What's left, and closing it
curl https://overpay.com/api/v1/spend_authorizations/SESSION_ID -H "Authorization: Bearer $OVERPAY_TOKEN"
curl -X POST https://overpay.com/api/v1/spend_authorizations/SESSION_ID/close -H "Authorization: Bearer $OVERPAY_TOKEN"
```

```ruby
session = client.spend_session(listing_id: "LISTING_ID", cap_cents: 200, expires_in_seconds: 3600)
session.turn(buyer_note: note) { |text| print text }
puts session.remaining_cents
session.close
```

## Behaviour

- **The cap is not a hold.** Opening takes nothing. Each turn is a metered order authorized at the
  remaining cap (up to the listing's per-turn maximum) and captured at cost.
- **Concurrent turns can't overspend**: each is sized under a lock on the session.
- **Limits**: cap up to $100.00; lifetime one minute to
  24 hours (default 1 hour).
- **Refusals**: `authorization_exhausted` (with `remaining_cents`), `authorization_closed` (closed
  or expired), `authorization_listing_mismatch`.
- **Closing** stops further turns; there is nothing to return.
