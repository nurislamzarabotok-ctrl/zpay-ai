# SDKs

All four are generated from the [OpenAPI file](https://overpay.com/api/v1/docs) the API is tested
against, and share flow names (camelCase in TypeScript): `place_and_pay`, `wait`, `stream`,
`request_quote`, `wait_for_quote`, `checkout`.

| Language | Package | Page |
|---|---|---|
| Ruby | `overpay` | [Ruby](/docs/sdks/ruby) |
| TypeScript | `@overpay/sdk` | [TypeScript](/docs/sdks/typescript) |
| Python | `overpay` | [Python](/docs/sdks/python) |
| Rust | `overpay-sdk` | [Rust](/docs/sdks/rust) |

## Installing

All four are on their registries at 0.0.1: `gem install overpay`, `npm install @overpay/sdk`,
`pip install overpay` and `cargo add overpay-sdk`. They are early, so a minor version may change the API.
The source is [fathom-x/overpay-sdk](https://github.com/fathom-x/overpay-sdk).

## Place and pay

Needs a token and credits ([Kickstart](https://overpay.com/docs/kickstart)).

```ruby
client = Overpay::Client.new(base_url: "https://overpay.com", token: ENV["OVERPAY_TOKEN"])
paid = client.place_and_pay(listing_id: "LISTING_ID", buyer_note: { prompt: "Write a haiku about the sea." })
final = client.wait(paid.order_id)
```

```typescript
const client = new Client({ baseUrl: "https://overpay.com", token: process.env.OVERPAY_TOKEN });
const paid = await client.placeAndPay({ listingId: "LISTING_ID", buyerNote: { prompt: "Write a haiku about the sea." } });
const final = await client.wait(paid.orderId).wait();
```

```python
client = overpay.Client("https://overpay.com", token=os.environ["OVERPAY_TOKEN"])
paid = client.place_and_pay(listing_id="LISTING_ID", buyer_note={"prompt": "Write a haiku about the sea."})
final = client.wait(paid.order_id).wait()
```

## Testing

Each SDK ships a fake server that answers every buyer call with the spec's examples, so tests need
no account or credits.
