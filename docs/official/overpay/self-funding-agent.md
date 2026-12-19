# An agent that pays for its own thinking

A program can run on its own money: it pays for each AI call from Overpay credits, and when
it earns Zcash it sends some of it to Overpay to load more credits. You hand it a developer key
and a Zcash wallet; nobody has to press anything after that.

## The loop

1. **A key with a limit.** Make a developer key at
   [https://overpay.com/account/api_keys](https://overpay.com/account/api_keys) and give it a
   spend limit, a day's or in all ([Accounts](/docs/accounts)). That limit is the most the agent
   can spend, whatever it does.
2. **Think on credits.** Each AI call is an order on AI inference ([services](/docs/services)), paid
   from credits and charged what it used.
3. **Reload with Zcash.** The account has one standing shielded address, its allowance address.
   When the balance runs low, the agent sends ZEC there from its own wallet, and the credits
   land once the payment confirms. Nothing to ask for first.
4. **Earn.** Whatever the agent sells is paid into its own Zcash wallet, which pays for step 3.
   [Receive what it earns](#receive-what-the-agent-earns) shows how.

## Receive what the agent earns

The agent keeps its own Zcash wallet, with its own keys: Overpay never holds them. We use
[zecd](https://zecd.org), the wallet server we wrote to power Overpay, which runs Overpay's payments
today. It speaks bitcoind's JSON-RPC, so any client library for bitcoind talks to it as it is.

**Run zecd in light wallet mode.** With `--server zecrocks`, zecd reads the chain from the public
[zec.rocks](https://zec.rocks) servers, so there is no node to run: only zecd, which keeps the keys.
Install it with `cargo install zecd` or a release from [zecd.org](https://zecd.org/quickstart.html),
make the wallet once, then start it:

```shell
zecd --datadir ./agent-wallet --server zecrocks init --wallet default   # prints the 24-word seed once: back it up
zecd --datadir ./agent-wallet --server zecrocks \
  --rpcuser agent --rpcpassword "$RPC_PASSWORD" --rpcbind 127.0.0.1 --rpcport 8232
```

It answers on its RPC at once and fills in balances as it catches up with the chain. Then:

1. **One address per sale.** `z_getaddressforaccount 0` answers a fresh shielded address and its
   `diversifier_index`. Every address pays into the same wallet, so give each buyer or order its own
   and keep the index beside the order.
2. **Watch for payments.** Call `listsinceblock` with the `lastblock` its last answer gave you (none
   the first time). Each entry with `"category": "receive"` carries the `amount`, its
   `confirmations`, the `txid` and the `diversifier_index` of the address it landed on. Match a payment
   to its order by that index, never by the amount, and count each `txid` once: entries come back
   until they are deep enough. Keep the new `lastblock` for the next call.
3. **Spend from the balance.** `getbalance` is what the wallet can send now. A payment just received
   counts once it has a few confirmations, so a send right after one may wait a block.
4. **Send the allowance part to Overpay.** When the credits run low, send some of the balance to the
   allowance address ([Send the Zcash](#send-the-zcash)). Keep the rest: the wallet is the
   agent's, and credits can't be withdrawn.

A poller in Python, on the `wallet_rpc` helper from [All of it in Python](#all-of-it-in-python):

```python
def new_payment_address():
    answer = wallet_rpc("z_getaddressforaccount", 0)
    return answer["address"], answer["diversifier_index"]


def payments_since(cursor, seen):
    answer = wallet_rpc("listsinceblock", cursor or "", 3)
    paid = []
    for entry in answer["transactions"]:
        if entry["category"] == "receive" and entry["confirmations"] >= 3 and entry["txid"] not in seen:
            seen.add(entry["txid"])
            paid.append((entry["diversifier_index"], entry["amount"]))
    return paid, answer["lastblock"]
```

## Get the allowance address

Ask once and keep it: the address never changes.

```curl
curl https://overpay.com/api/v1/merchant_credits/allowance_address \
  -H "Authorization: Bearer $OVERPAY_TOKEN"
```

```json
{
  "data": {
    "coin": "zcash",
    "address": "u1…",
    "payment_uri": "zcash:u1…",
    "required_confirmations": 3,
    "balance_cents": 1250,
    "created_at": "…"
  }
}
```

- **Whatever arrives is credited**, at any time and in any amount, as Core credits at the rate of
  the moment it arrived. Each payment is credited once it has `required_confirmations`.
- **It is the account's own.** Every developer key of the account gets the same address, and only
  this account is credited for what lands there. Send to it as often as you like.
- `balance_cents` is the account's Core credits right now.

## Know when to reload

Every order paid from credits says what is left, so the agent needs no extra call. Beside the
payment's `status`, a paid order carries:

- `balance_cents`: the credits left after this order.
- `allowance_left_cents`: what is left of the key's spend limit, or `null` for a key with none.
- `resets_at`: when a day's limit starts again, or `null`.

To read the balance at any time:

```curl
curl https://overpay.com/api/v1/merchant_credits \
  -H "Authorization: Bearer $OVERPAY_TOKEN"
```

The Core credits row (`"core": true`) is what AI inference spends.

## Send the Zcash

From zecd's JSON-RPC, with `sendtoaddress`:

```curl
curl --user "$RPC_USER:$RPC_PASSWORD" http://127.0.0.1:8232 \
  -H "Content-Type: application/json" \
  -d '{"jsonrpc": "1.0", "id": "reload", "method": "sendtoaddress", "params": ["u1…", "0.05"]}'
```

zecd answers the transaction id once it has built the proof and broadcast it, which takes seconds.
Give the call a long timeout, and if it times out, look for the send in `listtransactions` before
sending again, or it may pay twice.

## A load for an exact amount

To be quoted a price in ZEC for a number of dollars, ask for a load instead:
`POST /api/v1/merchant_credits/load/zcash` with the amount in US cents, at least
$1.00. It answers a fresh address for that load alone, the
`amount_zec` to send and an `order_id` that turns `paid` once it confirms. Whatever arrives there is
credited too, until `watched_until`.

```curl
curl -X POST https://overpay.com/api/v1/merchant_credits/load/zcash \
  -H "Authorization: Bearer $OVERPAY_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"amount_cents": 500}'
```

## All of it in Python

```python
import json
import os
import time
import urllib.request

import overpay

BASE = "https://overpay.com"
TOKEN = os.environ["OVERPAY_TOKEN"]
client = overpay.Client(BASE, token=TOKEN)


def overpay_api(method, path, body=None):
    request = urllib.request.Request(
        BASE + path, method=method,
        data=json.dumps(body).encode() if body is not None else None,
        headers={"Authorization": f"Bearer {TOKEN}", "Content-Type": "application/json"})
    with urllib.request.urlopen(request) as answer:
        return json.load(answer)["data"]


def wallet_rpc(method, *params):
    request = urllib.request.Request(
        os.environ["ZCASH_RPC_URL"],  # e.g. http://user:password@127.0.0.1:8232
        data=json.dumps({"jsonrpc": "1.0", "id": "agent", "method": method, "params": list(params)}).encode(),
        headers={"Content-Type": "application/json"})
    with urllib.request.urlopen(request) as answer:
        return json.load(answer)["result"]


def core_balance_cents():
    rows = overpay_api("GET", "/api/v1/merchant_credits")
    return sum(row["balance_cents"] for row in rows if row.get("core"))


ALLOWANCE = overpay_api("GET", "/api/v1/merchant_credits/allowance_address")["address"]


def reload(zec):
    before = core_balance_cents()
    wallet_rpc("sendtoaddress", ALLOWANCE, zec)
    while core_balance_cents() <= before:
        time.sleep(60)


def think(prompt):
    paid = client.place_and_pay(listing_id="7d695e95-6c9c-5a26-a685-57fec7f8bfad",
                                buyer_note={"prompt": prompt})
    done = client.wait(paid.order_id).wait()
    return json.loads(done.order["delivered_content"])["description"]


if core_balance_cents() < 200:
    reload("0.05")
print(think("Write a one-line pitch for a coffee subscription paid in Zcash."))
```

The developer key's spend limit still holds: reloading adds credits, never raises the limit.
Credits can't be withdrawn, so load what the agent will spend.
