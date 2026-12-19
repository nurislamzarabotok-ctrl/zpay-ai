# Build Weekend technical guide

### Can every idea work with an existing wallet?

No. Some ideas work with existing tools. Others need extra app code, wallet changes, or experimental development.

| Type | What it means | Examples |
| --- | --- | --- |
| Existing features | Use features already available in Zcash and supported tools. | Shielded payments, payment links, memos, viewing keys |
| App features | Add rules in your own software around Zcash features. | Marketplaces, subscriptions, document records, games, voting prototypes |
| Experimental work | Build or test features that need new cryptography or changes to wallets or transaction tools. | FROST, bound notes, memo stones, financial proofs |

Check the tools and limitations before choosing your project. Use test ZEC or simulated funds for experimental work.

### Can Zcash run my app's rules directly?

Zcash does not run general app code directly on the network. Your app must enforce many of its own rules.

Applied Zcash calls ways of combining existing Zcash features "near-programmability." Explain which rules the network enforces and which rules users must trust your app or its operator to follow.

See [Applied Zcash](https://appliedzcash.com/basics/smart-contracts/) for technical details.

### Which technical limitations should I check?

The following notes come from the existing event guidance. Check the relevant documentation before using a feature.

| Pattern | Current limitation |
| --- | --- |
| Bound notes | Requires transaction-building support beyond standard wallet interfaces. |
| Canonical action pairing | Implementation requires transaction-builder modifications. |
| Threshold keys | Experimental and unaudited. Testnet only. |
| Verified address | Proposal without a reviewed implementation. Testnet only. |
| Memo stones | Proposal without a reviewed implementation. Testnet only. |
| Batch payouts | Some wallets process only the first recipient without warning. |
| Wallet-native orders | The operator can fabricate orders under the documented mechanism. |
| Signature login | Wishlist feature requiring broader wallet support. |

Read the relevant Applied Zcash pattern pages for details. [Applied Zcash](https://appliedzcash.com/patterns/bound-notes/)

### Which Applied Zcash patterns could fit my category?

| Applied Zcash concept | Payments, Finance & Commerce | Identity, Access & Communication | Records & Verification | Governance & Coordination | Games & Entertainment | Developer Tools & Infrastructure |
| --- | --- | --- | --- | --- | --- | --- |
| Payment links | ✓ | ✓ |  | ✓ | ✓ | ✓ |
| Address per customer | ✓ |  |  |  | ✓ | ✓ |
| Watch-only keys | ✓ |  | ✓ | ✓ | ✓ | ✓ |
| Bound notes |  | ✓ | ✓ | ✓ | ✓ | ✓ |
| Polite actions | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| Wallet-native orders | ✓ |  |  | ✓ | ✓ | ✓ |
| Canonical action pairing |  |  | ✓ | ✓ | ✓ | ✓ |
| Threshold keys | ✓ |  | ✓ | ✓ |  | ✓ |
| Log in with Zcash |  | ✓ |  | ✓ | ✓ | ✓ |
| Verified address |  | ✓ | ✓ | ✓ | ✓ | ✓ |
| Memo stones |  |  | ✓ | ✓ | ✓ | ✓ |
| Batch payouts | ✓ |  |  | ✓ | ✓ | ✓ |
| Signature login (wishlist) |  | ✓ | ✓ | ✓ | ✓ | ✓ |

A check mark means the pattern could fit that category. It does not mean a working implementation or wallet support already exists.

#### What can each pattern help me build?

| Pattern | What it enables or helps implement | Example |
| --- | --- | --- |
| Payment links | Generate requests for payments with amounts, addresses, and memos. | Campus checkout |
| Address per customer | Associate incoming payments with customers or accounts. | Invoice reconciliation |
| Watch-only keys | Monitor transactions without granting spending authority. | Accounting dashboard |
| Bound notes | Prototype relationships between notes and application records. | Verification systems |
| Polite actions | Explore transaction construction practices that support application patterns. | Transaction-building tools |
| Wallet-native orders | Represent orders through wallet-compatible payment workflows. | Student marketplace |
| Canonical action pairing | Apply ordering rules to transaction actions. | Transaction verification tools |
| Threshold keys | Allow multiple parties to authorize transactions. | Shared treasury or inheritance tool |
| Log in with Zcash | Authenticate users through Zcash transaction workflows. | Campus message board |
| Verified address | Prototype mechanisms for verifying control of an address. | Wallet identity verification |
| Memo stones | Prototype mechanisms for recording and verifying commitments using memos. | Document timestamping |
| Batch payouts | Distribute payments to multiple recipients. | Payroll or scholarship distribution |
| Signature login | Explore wallet authentication through message signing. | Passwordless authentication |

[Back to the FAQ](/#faqs)
