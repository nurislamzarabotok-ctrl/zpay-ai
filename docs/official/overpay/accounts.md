# Accounts and tokens

An account is a 16-character account number, with no email or name required. It holds credits and
orders. A **token** acts as one account: send `Authorization: Bearer <token>` on every request.
A token can spend the account's credits; store it like a password.

Listings are readable without a token. Everything tied to an account needs one.

## Register with a Nostr key

`POST /api/v1/buyer/register`, signed with [NIP-98](https://github.com/nostr-protocol/nips/blob/master/98.md)
(an `Authorization: Nostr …` header holding a signed event for the URL and method). The first call
creates the account (201); later calls with the same key return it (200). Each call issues a new token.

```ruby
require "overpay"
require "overpay/nip98"

signer = Overpay::Nip98::Signer.new(ENV.fetch("NOSTR_PRIVATE_KEY_HEX"))
client = Overpay::Client.new(base_url: "https://overpay.com", signer: signer)
registration = client.buyer.register(token_name: "my-agent")
registration.account_number
registration.token
```

```rust
use overpay_sdk::{models::BuyerRegistrationRequest, Auth, Client, SecretKey};

let key = SecretKey::from_hex(&std::env::var("NOSTR_PRIVATE_KEY_HEX")?)?;
let client = Client::new("https://overpay.com")?;
let registration = client.buyer()
    .register(&BuyerRegistrationRequest::default(), Auth::Nip98(&key))
    .await?
    .parse()?;
```

The key is the only way to get new tokens for that account. If you lose it, only the tokens you
already hold still work.

`POST /api/v1/buyer/web_session` returns a one-time link, valid for five minutes, that signs a
browser in to the account (to load credits, for example):

```curl
curl -X POST https://overpay.com/api/v1/buyer/web_session \
  -H "Authorization: Bearer $OVERPAY_TOKEN"
```

```ruby
puts client.buyer.web_session.login_url
```

## Sign in with a code

For a program that can't take a browser redirect: over SSH, in a container, or run by an agent.
It is the OAuth device flow (RFC 8628) with PKCE (`S256`), the way you sign in on a TV:

1. `POST /oauth/device_authorization` with your `client_id` (any name), `client_name` and
   `code_challenge`. You get a `device_code`, a `user_code` such as `BCDF-GHJK`, a link and an
   `interval`.
2. Show the person the link (`verification_uri_complete`) and the code. They open it on any
   device, sign in, check the code and choose Allow.
3. Every `interval` seconds, ask `POST /oauth/token` with
   `grant_type=urn:ietf:params:oauth:grant-type:device_code`, the `device_code` and your
   `code_verifier`. It answers `authorization_pending` until they decide, then the token.
4. If you can't keep asking, the page they allowed on shows a code to paste into your program.
   Trade it at `POST /oauth/token` with `grant_type=authorization_code`, the verifier and
   `redirect_uri=urn:ietf:wg:oauth:2.0:oob`. One token comes from either way, not both.

The codes work for 15 minutes.

```ruby
flow = Overpay::Flows::DeviceFlow.start(client, client_name: "My tool")
puts "Open #{flow.verification_uri_complete} and check the code #{flow.user_code}"
token = flow.wait.access_token
```

## OAuth with PKCE

For a program running on a person's machine with a browser on the same machine. Authorization-code flow with PKCE (`S256`):

1. Register once: `POST /oauth/clients` with a name and redirect URI.
2. Send the person to `/oauth/authorize`; they sign in and approve.
3. The browser returns to your redirect URI with a `code`.
4. Exchange the code and verifier at `POST /oauth/token`.

The redirect URI must be loopback (`http://127.0.0.1:<port>/…` or `http://localhost:<port>/…`).
Server metadata: [`/.well-known/oauth-authorization-server`](https://overpay.com/.well-known/oauth-authorization-server).

```ruby
flow = Overpay::Flows::PkceFlow.start(client, client_name: "My tool",
                                              redirect_uri: "http://127.0.0.1:8765/callback")
puts "Open #{flow.authorize_url}"
# when the browser returns to /callback with code and state:
token = flow.finish(code: params["code"], state: params["state"]).access_token
```

## Developer keys

Made at [Developer keys](https://overpay.com/account/api_keys). Each has a name, an expiry (never, or
7, 30, 90, 365 days) and a
last-used time. The key is shown once, then only its last four characters. Revoke it there.

**Spend limit**: an optional cap per UTC day or in total, net of refunds, on what the key pays from
credits through the API (placing with `"pay": "merchant_credits"`, renewing, redeeming). A payment
over it takes nothing and is refused with `code: "spend_limit_reached"`: a `402`, or the
`payment.code` of an order placed in the same call, which stays unpaid.

```json
{
  "error": "…",
  "code": "spend_limit_reached",
  "spend_limit_cents": 500,
  "spend_limit_period": "day",
  "remaining_cents": 120,
  "resets_at": "2026-12-09T00:00:00Z"
}
```

The SDKs raise `SpendLimitReached`. Give each agent its own limited key.

## Errors

A missing, wrong or revoked token is `401`, `code: "unauthorized"`. While sign-ups are paused,
`buyer/register` returns `503`, `code: "upstream_unavailable"`, for a new key; an existing account
still gets its token.
