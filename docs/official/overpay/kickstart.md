# Kickstart

To have an agent walk you through it instead, give it this:

```prompt
Give me a tour of Overpay's API. Read https://overpay.com/docs/kickstart.md and
https://overpay.com/llms.txt first, then:

1. Summarize the model in a few sentences: accounts, credits, listings, orders.
2. Call GET https://overpay.com/api/v1/listings (no key needed) and show a short
   table: title, price, how each is bought.
3. Walk through the Kickstart steps one at a time, showing each request
   before you send it and the answer after.
4. For Amazon purchases, read the guide: https://overpay.com/docs/guides/amazon.md

Ask before creating an account, using a token or spending credits. Don't
invent endpoints: if the docs don't show one, say so.
```

Every request goes to `https://overpay.com/api/v1`; every answer is JSON with the result under `data`.

## 1. List what's for sale

No token needed:

```curl
curl https://overpay.com/api/v1/listings
```

```ruby
require "overpay"

client = Overpay::Client.new(base_url: "https://overpay.com")
client.listings.list.each { |listing| puts "#{listing.id}  #{listing.title}  #{listing.price_usd}" }
```

Each listing has `listing_type`, `pricing_mode` (`fixed` or `metered`) and a `buyer_note_schema`
for what an order must send. Note the `id` of **AI Inference**; step 4 uses it.

## 2. Get a token

Send it as `Authorization: Bearer <token>`. Three ways to get one (details in
[Accounts and tokens](/docs/accounts)):

- **A developer key** from [Developer keys](https://overpay.com/account/api_keys), with an expiry and
  an optional spend limit. Shown once. The quickest.
- **Register with a Nostr key**: `POST /api/v1/buyer/register`, signed with NIP-98.
- **OAuth with PKCE**: a person approves your program and it receives a token for their account.

Registering with the Ruby SDK:

```ruby
require "overpay"
require "overpay/nip98"

signer = Overpay::Nip98::Signer.new(ENV.fetch("NOSTR_PRIVATE_KEY_HEX"))
client = Overpay::Client.new(base_url: "https://overpay.com", signer: signer)
registration = client.buyer.register
puts registration.token   # spends the account's credits: keep it secret
```

## 3. Add credits

A person loads credits at [https://overpay.com/credits/load](https://overpay.com/credits/load)
in ZEC, at least $1. For an
account registered with a key, `POST /api/v1/buyer/web_session` returns a one-time link that signs a
browser in to it. Check the balance:

```curl
curl https://overpay.com/api/v1/merchant_credits \
  -H "Authorization: Bearer $OVERPAY_TOKEN"
```

```ruby
client = Overpay::Client.new(base_url: "https://overpay.com", token: ENV.fetch("OVERPAY_TOKEN"))
puts client.wallet.core_balance_cents
```

A program can load its own credits with Zcash, sent to its account's standing address
(`GET /api/v1/merchant_credits/allowance_address`); see
[An agent that pays for its own thinking](/docs/guides/self-funding-agent).

## 4. Place an order

AI inference is metered. `authorization_cents` caps the turn; what isn't used returns to your
balance on delivery. `buyer_note` is a JSON string matching the listing's `buyer_note_schema`.

```curl
curl https://overpay.com/api/v1/orders \
  -H "Authorization: Bearer $OVERPAY_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "listing_id": "LISTING_ID",
    "buyer_note": "{\"prompt\": \"Write a haiku about the sea.\"}",
    "authorization_cents": 25,
    "pay": "merchant_credits"
  }'
```

```ruby
paid = client.place_and_pay(listing_id: "LISTING_ID",
                            buyer_note: { prompt: "Write a haiku about the sea." },
                            authorization_cents: 25)
client.stream(paid.order_id) { |words| print words }
```

The response is the order, already paid, with a `payment` object.

## 5. Read the result

Poll the order until `fulfillment_status` is `delivered`, or `failed`, `cancelled` or `rejected`
(those return the credits):

```curl
curl https://overpay.com/api/v1/orders/ORDER_ID \
  -H "Authorization: Bearer $OVERPAY_TOKEN"
```

```ruby
final = client.wait(paid.order_id)
puts final.order.delivered_content
```

`partial_content` holds the output so far while it runs. `GET /api/v1/merchant_credits/transactions`
shows the charge and the release.

## Next

- [Buy anything on Amazon](/docs/guides/amazon)
- [Agentic Services](https://overpay.com/docs/services)
- [API reference](/docs/reference)
