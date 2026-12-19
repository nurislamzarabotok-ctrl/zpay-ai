# Zcash Build Weekend — Participant & AI Builder Guide

Build a working project that uses Zcash or contributes to its ecosystem.

This guide contains event details, challenges, challenges, project ideas, technical resources, judging criteria, and submission requirements. Give it to Claude, Codex, or another coding assistant as project context.

**Updated December 17, 2026, from the event website’s current project files.** Check the official website and Telegram for updates. Official rules and organizer announcements take precedence over this guide.

## 1. Essential links

- Official website: https://buildz.cash
- Registration: https://luma.com/event/evt-be1RhNGinpKbPaJ
- Community and event coordination: https://t.me/zcashkz
- Telegram Submission topic: https://t.me/zcashkz/595
- Project submission form: https://buildz.cash/submit
- Technical guide: https://buildz.cash/guides/TECHNICAL-GUIDE.md
- README template: https://buildz.cash/guides/PROJECT-README-TEMPLATE.md
- Unstoppable challenge: https://buildz.cash/challenge/unstoppable
- Zingo challenge: https://buildz.cash/challenge/zingo
- Developer toolkit: https://buildz.cash/#toolkit
- Organizer contact: support@zcash.me

## 2. Dates and deadlines

**All official event times are Astana time, UTC+5.**

| Milestone | Date and time |
| --- | --- |
| Preparation and advance building | Allowed before Build Weekend |
| Build Weekend starts | Saturday, December 19, 2026, at 11:00 AM |
| Project submission deadline | Sunday, December 20, 2026, at 11:59 PM |
| Judging | Approximately one week after Build Weekend |
| Results | Announced on the official website and Telegram after judging |
| Target prize payout date | December 28, 2026; subject to organizer confirmation |

Machine-readable event times:

- Start: `2026-12-19T11:00:00+05:00`
- Submission deadline: `2026-12-20T23:59:00+05:00`

The submission deadline is **December 20 at 18:59 UTC**.

Submit during Build Weekend. Posting a video alone does not complete your submission: you must also complete the website form before the deadline.

**Schedule clarification:** The project files contain a review countdown ending December 29 at 00:00 UTC+5, while the rules describe a week-long review and a December 28 target payout. Treat the exact results and payout sequence as awaiting organizer confirmation.

## 3. Who can participate?

- Students, graduates, and developers aged **16 or older**.
- Participation is free.
- Participate online through Telegram.
- Work alone or in a team of **up to four people**.
- Each person may belong to only one team.
- Each team may submit one project.
- Teams may form before or during the event.
- Every participant, including every teammate, must register individually on Luma.
- Use your real name and a valid personal email address.
- Use the same registration emails in the project submission form.
- Projects may be submitted in any language.
- Organizers speak English; some participants and volunteers may speak Kazakh and/or Russian.

The current submission form requires a **Kazakhstan phone number starting with +7**. If you cannot provide one, contact the organizers early for instructions.

Zcash Community Managers, judges, prize-payment approvers and signers, organizer staff, and their immediate family members and project teammates are not eligible to win prizes.

Organizers may check identity, contact details, and age. False identities, duplicate or automated registrations, disposable or shared role email addresses, rule violations, late registration, and legally required restrictions may affect eligibility.

## 4. What should you build?

Submit a working implementation, prototype, or demonstrable contribution that:

1. Solves a clear problem or makes a useful contribution.
2. Makes meaningful use of Zcash or helps its ecosystem.
3. Can be reviewed and tested.
4. Includes source code and sufficient documentation.
5. Fits one primary challenge or challenge.

You do not need to:

- Build a finished commercial product.
- Implement zero-knowledge proofs from scratch.
- Create a new wallet or blockchain.
- Use an idea from this guide.
- Limit yourself to Applied Zcash patterns.

Eligible work includes apps, wallet improvements, localization, accessibility, libraries, APIs, developer tools, node infrastructure, monitoring, security research, and protocol contributions. Documentation can accompany software or infrastructure work.

Slides, mockups, generated interfaces, or Zcash branding alone are insufficient.

### Can you start early?

Yes. You may prepare, start building early, or submit an existing project.

Judges assess the **entire submitted project**, including work completed before Build Weekend. Explain your advance work, reused components, and your own contributions.

## 5. challenges and prizes

Choose **one** of the following eight entry options.

Prizes are stated in USD and paid in ZEC.

| Entry option | First | Second | Third | Pool |
| --- | ---: | ---: | ---: | ---: |
| I. Payments, Finance & Commerce | $400 | $200 | $100 | $700 |
| II. Identity, Access & Communication | $350 | $200 | $100 | $650 |
| III. Records & Verification | $350 | $200 | $100 | $650 |
| IV. Governance & Coordination | $350 | $200 | $100 | $650 |
| V. Games & Entertainment | $350 | $200 | $100 | $650 |
| VI. Developer Tools & Infrastructure | $400 | $200 | $100 | $700 |
| The Unstoppable Challenge | $200 | $100 | $50 | $350 |
| Integrating Zcash Names into Zingo | $400 | $200 | $100 | $700 |
| **Total** | | | | **$5,050** |

Both challenges follow the same judging, payout, and redistribution rules as the six challenges.

The submission form currently uses the existing labels **“Unstoppable Open-Source Challenge”** and **“Zingo × Zcash Name Service Challenge.”** These correspond to The Unstoppable Challenge and Integrating Zcash Names into Zingo, respectively.

Choose according to the project's main purpose. A merchant checkout app fits Payments; a reusable checkout SDK fits Developer Tools. A project can combine several ideas while entering only one option.

### challenge I — Payments, Finance & Commerce

Improve how people pay, earn, sell, and manage money.

Ideas:

- Campus café checkout with KZT prices and ZEC payments.
- Donation pages and invoice generators.
- Payment-based tickets, subscriptions, content, or API access.
- Student freelance or second-hand textbook marketplaces.
- Budgeting and accounting dashboards.
- Watch-only club accounting.
- KZT-denominated payroll settled in ZEC.
- Scholarship or grant distribution.
- AI agent payments.
- Conditional payment services.
- Shared treasuries, recovery, or inheritance prototypes.
- Exchange and cross-chain integrations.

**Suggested starter:** Campus Café Checkout.

**Minimum demonstration for this starter:** Select a product, calculate its price in ZEC, generate a payment request, and detect payment.

### challenge II — Identity, Access & Communication

Help people communicate, establish identities, and access services while controlling what they share.

Ideas:

- Wallet-based authentication.
- Zcash Names and Zcash.me integrations.
- Contact directories and profiles.
- Student or club membership verification.
- Event check-in and access credentials.
- Reputation systems.
- Pseudonymous campus message boards.
- Wallet-to-wallet messaging through shielded memos.
- Experimental message signing.

**Suggested starter:** Campus Message Board.

**Minimum demonstration for this starter:** Publish posts and support at least one method of verifying wallet or profile identity.

### challenge III — Records & Verification

Help people verify information, claims, ownership records, and events.

Ideas:

- Research document timestamping.
- File integrity verification.
- Competition or university certificates.
- Authorship attestations.
- Audit trails and provenance challengeing.
- Application-managed ownership registries.
- Commit-reveal submissions.
- Payment receipts and selective disclosure.
- Experimental financial proofs.

**Suggested starter:** Research Timestamping.

**Minimum demonstration for this starter:** Register a commitment to a file using Zcash and verify whether the file has changed.

### challenge IV — Governance & Coordination

Help groups make decisions, organize activities, and allocate resources.

Ideas:

- Student club proposals and voting.
- Membership-based polls.
- Delegation prototypes.
- Club budget allocation.
- Grant or scholarship selection.
- Community funding coordination.
- Prediction and decision markets using test credits.

**Suggested starter:** Student Club Voting.

**Minimum demonstration for this starter:** Create a proposal, establish voter eligibility, collect votes, and calculate results.

### challenge V — Games & Entertainment

Create games involving hidden information, verifiable outcomes, progression, and rewards.

Ideas:

- Commit-reveal rock-paper-scissors.
- Verifiable Battleship.
- Hidden-information card games.
- Randomness verification.
- Virtual pets and progression systems.
- Application-managed collectibles.
- Campus treasure hunts.
- Quizzes, quests, and competitions.
- In-game economies using test credits.

**Suggested starter:** Verifiable Rock-Paper-Scissors.

**Minimum demonstration for this starter:** Two players record commitments using Zcash, reveal their moves, and verify the outcome.

Use test credits, simulated assets, or testnet funds. Real-money gambling is outside the event's scope.

### challenge VI — Developer Tools & Infrastructure

Improve wallets, help developers, and strengthen the network.

Ideas:

- ZIP-321 payment link and QR-code generators.
- Zcash Names wallet integrations.
- Wallet localization and accessibility.
- Memo encoding and validation tools.
- Payment notification services.
- SDKs, APIs, libraries, and starter repositories.
- Wallet compatibility tests.
- Interactive developer playgrounds.
- Full node deployment in Kazakhstan.
- Light wallet infrastructure.
- Network health and mining dashboards.
- Privacy analysis and security testing.
- FROST signing tools.
- ZIP or protocol contributions.

**Suggested starter:** Zcash Payment Link Generator.

**Minimum demonstration for this starter:** Enter an address, amount, and memo; generate and validate a payment link and QR code.

**Infrastructure alternative:** Deploy a node and demonstrate synchronization, block height, peers, uptime, and resource monitoring.

## 6. The Unstoppable Challenge

**Official wallet sponsor of Zcash Build Weekend**

Unstoppable is an open-source, non-custodial wallet for iOS and Android that brings shielded Zcash together with Bitcoin, Ethereum and other assets. Users control their keys, with privacy features including Tor connectivity and a duress mode for situations involving coercion.

Its native Swift and Kotlin codebases give builders a foundation for bringing Zcash privacy to users who also hold other assets.

- Website: https://unstoppable.money
- Challenge page: https://buildz.cash/challenge/unstoppable

### Prize pool

| First | Second | Third | Total |
| ---: | ---: | ---: | ---: |
| $200 | $100 | $50 | $350 |

### Project ideas

Build on Unstoppable’s open-source codebase to add features, improve functionality, or fork the wallet and create your own. Explore new Zcash use cases and choose your own direction.

1. **Build your own wallet:** Fork Unstoppable and create a wallet with your own brand, interface and features.
2. **Universal claim links:** Enable users to create and redeem Zcash claim links across platforms such as Zillions, Vizor and Zodl.
3. **Merchant payments:** Build tools for businesses to accept ZEC, generate invoices and manage payments.
4. **Privacy features:** Explore network privacy, transaction privacy and privacy controls.
5. **Wallet for Kazakhstan:** Introduce Kazakh language support, KZT balance displays and payment features for Kazakhstan.
6. **Coinholder voting:** Add private voting weighted by eligible shielded ZEC at a snapshot, without sending or locking funds.

These are ideas to get you started. You are free to build something entirely different.

### Developer resources

| Resource | Description | Links |
| --- | --- | --- |
| Unstoppable Wallet | Fork the wallet, build your own or extend its functionality. | [iOS](https://github.com/horizontalsystems/unstoppable-wallet-ios) · [Android](https://github.com/horizontalsystems/unstoppable-wallet-android) |
| Unstoppable Developer Guides | Understand the wallet architecture, setup and contribution process. | [iOS](https://github.com/horizontalsystems/unstoppable-wallet-ios/blob/master/CONTRIBUTE.md?plain=1) · [Android](https://github.com/horizontalsystems/unstoppable-wallet-android/blob/master/AGENTS.md) |
| Zcash Wallet SDKs | Implement wallet functionality, transactions and shielded payments. | [Swift](https://github.com/zcash/zcash-swift-wallet-sdk) · [Kotlin](https://github.com/zcash/zcash-android-wallet-sdk) |
| ZIP-321 | Implement Zcash payment requests, invoices, payment links and QR codes. | [Specification](https://zips.z.cash/zip-0321) |
| Claim Link Implementations | Explore how other wallets create and redeem claim links and gift cards. | [Zillions](https://github.com/anoma/zillions) · [Vizor](https://github.com/chainapsis/vizor-wallet) · [Zodl](https://github.com/zodl-inc/zodl-ios) |
| Zcash Testnet | Test wallet functionality and transactions without spending real ZEC. | [Testnet Guide](https://zcash.readthedocs.io/en/latest/rtd_pages/testnet_guide.html) |

Coinholder voting references:

- [Vizor voting guide](https://vizor.cash/blog/vizor-coinholder-voting/)
- [Zodl voting code](https://github.com/zodl-inc/zodl-ios/tree/main/secant/Sources/Features/Voting)

## 7. Integrating Zcash Names into Zingo

A challenge from **Zingo Labs × Zcash Names**.

- Challenge page: https://buildz.cash/challenge/zingo

### Prize pool

| First | Second | Third | Total |
| ---: | ---: | ---: | ---: |
| $400 | $200 | $100 | $700 |

### Project ideas

Extend Zingo Wallet's integration with Zcash Name Service (ZNS) to improve privacy, payments and name registration.

1. **Nym integration:** Add POST support to ZingoLib’s Nym integration so ZNS lookups can travel through the mixnet while maintaining a responsive user experience.
2. **Reverse lookup:** Extend payment history with the ZNS SDK’s reverse lookup functionality. Route lookups through Nym to avoid exposing payment counterparties to the indexer.
3. **Profile verification:** Integrate the Zcash.me API to display recipient profiles, social accounts and verification status before confirming a payment.
4. **In-app name registration:** Prompt users to claim available Zcash names and register them directly in Zingo. Let users optionally use a registered name as their wallet name.
5. **Name-holder petitions:** Let Zcash name holders create and sign petitions in Zingo. Verify name ownership, prevent duplicate signatures per name and display a verifiable list of signatures.

These are project ideas, not mandatory requirements. Each team can focus on one or more integrations.

### Developer resources

| Resource | Description | Links |
| --- | --- | --- |
| Zingo Wallet | Wallet codebases for building and extending Zingo. | [Desktop](https://github.com/zingolabs/zingo-pc) · [Mobile](https://github.com/zingolabs/zingo-mobile) |
| ZingoLib | Extend the wallet engine powering Zingo Desktop and Mobile. | [GitHub](https://github.com/zingolabs/zingolib) |
| Zcash Names | Explore Zcash Name Service, search and register names. | [Website](https://www.zcashnames.com/) |
| Zcash Names Testnet | Test ZNS name resolution and registration on testnet. | [Website](https://testnet.zcashnames.com/) |
| ZNS Resolver & SDK | Resolve Zcash names to wallet addresses. | [GitHub](https://github.com/zcashme/zns-resolver) |
| Nym × Zcash SDK | Route network requests through the Nym mixnet. | [Documentation](https://zcash-sdk.nym.com/) |
| ZNS Mint | Integrate name registration into wallet applications. | [GitHub](https://github.com/zcashme/zns-mint) |
| Zcash.me Directory | Retrieve name profiles, addresses and verification information. | [GitHub](https://github.com/zcashme/directory) |
| Zcash.me Wallet API | Display recipient profiles, social accounts and verification status. | [Cake Wallet example](https://github.com/cake-tech/cake_wallet/blob/c4719316594b62627501703968ea22ab965e9c0e/lib/entities/parse_address_from_domain.dart#L530-L547) |

The Cake Wallet link points to an API lookup example from an unmerged contribution, pinned to a specific commit. Treat it as reference code and confirm the current API behavior before implementation.

## 8. Technical expectations and limitations

### Choose a realistic implementation

| Approach | Examples |
| --- | --- |
| Existing Zcash features and supported tools | Shielded payments, payment links, memos, viewing keys |
| Application logic around Zcash | Marketplaces, subscriptions, voting, document records, games |
| Experimental development | Threshold signing, bound notes, memo stones, shielded message signing, financial proofs |

Check actual support in your selected wallet, SDK, and network before committing to a design.

### Zcash does not run arbitrary application code

Many application rules must be implemented by your software.

Explain separately:

- What Zcash guarantees.
- What your app enforces.
- What depends on a server, operator, issuer, or third party.
- What remains experimental or simulated.

### Limitations highlighted by the event guidance

These are planning cautions from the event materials. Check current primary documentation before implementation.

| Feature or pattern | Limitation |
| --- | --- |
| Bound notes | Requires transaction-building support beyond standard wallet interfaces |
| Canonical action pairing | Requires transaction-builder modifications |
| Threshold keys | Described as experimental and unaudited; testnet only |
| Verified address | Described as a proposal without a reviewed implementation; testnet only |
| Memo stones | Described as a proposal without a reviewed implementation; testnet only |
| Batch payouts | Some wallets may process only the first recipient |
| Wallet-native orders | The operator can fabricate orders under the documented mechanism |
| Signature login | Described as a wishlist feature requiring broader wallet support |

Additional design cautions:

- Zcash does not natively enforce arbitrary escrow, recurring payments, inheritance conditions, or spending policies.
- FROST alone does not enforce time locks or inactivity conditions.
- A KZT price paid in ZEC is not KZT settlement; fiat settlement requires an external provider.
- Wallet control does not prove a person's real identity, age, or student status.
- Ownership of a Zcash name does not prove that its holder is a unique person.
- Timestamping a commitment does not prove truth, authorship, or legal ownership.
- Shielded transactions alone do not establish voter eligibility, prevent duplicate votes, or guarantee election integrity.
- Game rules, randomness, disputes, and arbitrary asset ownership require additional mechanisms.
- Node geography and regional hashrate claims require careful sourcing; blockchain data alone cannot establish regional hashrate reliably.

## 9. Development resources

### Learn and explore

- ZecHub:
  https://zechub.wiki
- Applied Zcash:
  https://appliedzcash.com
- Mastering Zcash Guide:
  https://maxdesalle.com/mastering-zcash/
- ZecBlock Tools:
  https://zecblock.com/tools
- Zcash Improvement Proposals:
  https://zips.z.cash
- Community technical support:
  https://forum.zcashcommunity.com/c/support/12
- Event developer toolkit:
  https://buildz.cash/#toolkit

### Core infrastructure

- Zebra full node:
  https://github.com/ZcashFoundation/zebra
- lightwalletd:
  https://github.com/zcash/lightwalletd
- zecd:
  https://zecd.org/
- Zcash Rust libraries:
  https://github.com/zcash/librustzcash
- Zcash Foundation FROST:
  https://github.com/ZcashFoundation/frost

### Applied Zcash references

- Payment links:
  https://appliedzcash.com/basics/payment-links/
- Address per customer:
  https://appliedzcash.com/basics/address-per-customer/
- Watch-only keys:
  https://appliedzcash.com/basics/watch-only-keys/
- Application rules and near-programmability:
  https://appliedzcash.com/basics/smart-contracts/
- Bound notes:
  https://appliedzcash.com/patterns/bound-notes/
- Wallet-native orders:
  https://appliedzcash.com/patterns/wallet-native-orders/
- Batch payouts:
  https://appliedzcash.com/patterns/batch-payouts/
- Threshold keys:
  https://appliedzcash.com/patterns/threshold-keys/
- Transaction-based login:
  https://appliedzcash.com/patterns/log-in-with-zcash/
- Verified address:
  https://appliedzcash.com/patterns/verified-address/
- Memo stones:
  https://appliedzcash.com/patterns/memo-stones/
- Canonical action pairing:
  https://appliedzcash.com/patterns/action-pairing/
- Polite actions:
  https://appliedzcash.com/patterns/polite-actions/
- Signature login wishlist:
  https://appliedzcash.com/wishlist/signature-login/

## 10. Wallets and test funds

Both mainnet and testnet submissions are accepted.

**Use testnet or simulated funds for experimental or unaudited code that controls, holds, or transfers funds.**

Testnet Zcash is commonly called **TAZ** and has no real-money value.

Wallet options listed in the event materials include:

- Zingo: https://zingolabs.org/zingo/
- Zingo desktop: https://github.com/zingolabs/zingo-pc
- Zingo mobile: https://github.com/zingolabs/zingo-mobile
- Zkool: https://hhanh00.github.io/zkool2/
- Vizor: https://vizor.cash
- Unstoppable: https://unstoppable.money
- Zodl: https://zodl.com
- Edge: https://edge.app
- Cake Wallet: https://cakewallet.com
- Zillions: https://zillions.money
- Noir Wallet: https://zknoir.com
- Brave Wallet: https://brave.com/wallet/

Verify testnet support for the exact build you install. Some wallets require enabling testnet or installing a separate build.

Testnet resources listed in the event materials:

- TAZ faucet:
  https://fauzec.com/
- Additional faucet:
  https://faucet.testnet.valargroup.dev
- Zcash Testnet Guide:
  https://zcash.readthedocs.io/en/latest/rtd_pages/testnet_guide.html
- Zcash Names Testnet:
  https://testnet.zcashnames.com/

Faucet availability and wallet compatibility may change.

## 11. AI tools, existing code, and attribution

Claude, Codex, and other AI tools are allowed.

You must:

- Understand your implementation and be able to explain it.
- Identify your own contributions.
- Disclose significant AI-generated code.
- Identify existing work and third-party components.
- Follow licenses and attribution requirements.
- Demonstrate that your claimed functionality works.

Do not present mocked transactions, simulated integrations, or planned features as completed functionality.

## 12. Privacy, security, and conduct

- Keep private keys, seed phrases, passwords, API credentials, and other secrets out of repositories, videos, and submissions.
- Provide personal contact details through the submission form.
- Include required team names in the README, but leave out private phone numbers and emails.
- Explain what data is collected, who can access it, and what remains private.
- Disclose application trust assumptions and known weaknesses.
- Use testnet or simulated funds for experimental fund-handling code.
- Do not submit malware, illegal content, or projects that compromise users' privacy or security.
- Real-money gambling is outside the event's scope.
- Treat others respectfully. Harassment, discrimination, cheating, and plagiarism may lead to disqualification.

## 13. Judging

| Criterion | Weight |
| --- | ---: |
| Functionality | 30% |
| Use of Zcash | 25% |
| Usefulness & Creativity | 20% |
| Privacy & Security | 15% |
| Code Quality & Documentation | 10% |

Each criterion receives a score from 0 to 5.

Weighted points for each criterion:

`criterion score / 5 × criterion weight`

The weighted points sum to a score out of 100.

Judges look for:

- A working core feature or demonstrable contribution.
- A useful, implemented role for Zcash.
- A clear problem, audience, and benefit.
- Accurate privacy claims and reasonable protections.
- Understandable code and reproducible setup and testing.

Complexity alone does not earn a higher score.

### Placement thresholds

| Place | Minimum average score |
| --- | ---: |
| First | 80/100 |
| Second | 70/100 |
| Third | 60/100 |

Meeting a threshold does not guarantee a prize; the project must also rank high enough.

Ties are resolved by:

1. Higher Use of Zcash score.
2. Higher Functionality score.

Judges review code and documentation after Build Weekend. A live presentation is not required.

## 14. Submission process

NOTE: Each project can enter only one category. If it also qualifies for a challenge, complete the submission form twice using the same GitHub repository, commit and demo video: once for the category and once for the challenge.

### Step 1 — Finish the reviewable version

- Include a root-level `README.md`.
- Push all files needed to install, run, and test the project.
- Use a public GitHub repository, or a private repository with judge access.
- Choose one challenge or challenge.
- Identify the exact final commit.
- Check that no secrets or private contact details are exposed.

### Step 2 — Record your demo

**Maximum length: three minutes.**

Show:

- How someone interacts with the project.
- One use case from start to finish.
- Working Zcash functionality or your ecosystem contribution.
- The result produced.

Record readable screen content and an audible explanation. Slides, video editing, and appearing on camera are not required.

For infrastructure, tools, research, or protocol work, demonstrate the contribution through commands, tests, measurements, or other reviewable results.

### Step 3 — Post the video on Telegram

Post in:

https://t.me/zcashkz/595

Copy the link to your actual video message.

### Step 4 — Complete the website form

https://buildz.cash/submit

Prepare:

- Submitter's full name.
- Personal email matching Luma registration.
- Kazakhstan phone number starting with +7.
- Up to three teammate email addresses matching their registrations.
- University or organization; choose None or Other if appropriate.
- One selected challenge or challenge.
- GitHub repository URL.
- Full Git commit hash.
- Telegram demo-video message link.

The current form expects:

- An HTTPS GitHub repository URL, such as `https://github.com/team/project`.
- A full 40- or 64-character hexadecimal commit hash.
- A Telegram message link under `https://t.me/zcashkz/...`.

A branch name or shortened commit hash is insufficient.

To obtain the full commit hash, run:

`git rev-parse HEAD`

Project name and description belong in the repository's README.

### Step 5 — Confirm submission

Complete the form before **December 20, 2026, at 23:59 UTC+5**.

Wait for a successful submission confirmation and keep the submission reference.

Judges assess the identified commit. Later commits, replacement files, and updated documentation are not accepted for judging after the cutoff.

## 15. README checklist

Use the official template and include the additional rule requirements below.

### Project and team

- Project name.
- Primary challenge or challenge.
- Every team member's name and role.
- Project license.

### Problem and solution

- Who the project is for.
- What problem it solves.
- What works now.
- How the main use case works.

### Zcash integration or contribution

- Why Zcash is relevant.
- Tools, libraries, protocols, and services used.
- Network used: mainnet, testnet, or simulation.
- Which guarantees come from Zcash.
- Which depend on your application or third parties.
- What information remains private and who can see it.

### Installation and running

- Prerequisites and supported environment.
- Dependencies.
- Installation commands.
- Configuration instructions using placeholders for secrets.
- Commands to run the project.

### Testing

- Test commands or manual verification steps.
- Expected results.
- Instructions for reproducing the core demonstration.

### Limitations

- Incomplete features.
- Known issues.
- Security and privacy assumptions.
- Experimental or mocked components.

### Existing work and AI assistance

- Work completed before Build Weekend.
- Your team's contributions.
- Reused code, libraries, and applicable licenses.
- Significant AI assistance.

### Submitted version and demo

- Repository URL.
- Clear identification of the submitted version.
- Demo-video link.
- Application URL, if available.

Provide the final exact commit hash in the submission form. Avoid repeatedly creating new commits just to insert a commit's own hash into that same commit.

If a template section does not apply, write “Not applicable” and explain why.

The README should let judges understand, install, run, and test the project without contacting your team.

## 16. Prize payment and ownership

- Prizes are awarded per project, not per participant.
- Each project may receive one prize in one entry option.
- Team prizes are split equally unless the team agrees otherwise in writing before payout.
- Judges do not have to award every placement.
- Unawarded amounts are redistributed proportionally among qualifying placements within that entry option.
- If only one project qualifies, it receives that entry option's full allocation.
- If no project qualifies in an entry option, its allocation is redistributed proportionally among qualifying winners elsewhere, after within-option redistribution.
- Organizers intend to distribute the full $5,050. If no project qualifies anywhere, organizers must resolve the outcome.
- The USD-to-ZEC exchange rate and conversion date have not yet been announced.
- Winners must provide a shielded Zcash address through the official secure process published at buildz.cash.
- Wallet addresses sent through messages, chat, or email replies are not accepted for payout.
- Winners are responsible for applicable taxes.

Participants retain ownership of their projects, subject to their chosen and third-party licenses. Submission permits organizers to display project names, descriptions, repository links, and demo footage to promote the event and Zcash.

The rules identify the Zcash Network School grant recipients as organizers and specify the laws of the Republic of Kazakhstan as governing law. See the full official rules for complete terms.

**Prize safety:** Organizers will never message you first asking you to claim a prize, and will never ask for your seed phrase, private keys, or passwords. Verify prize instructions at https://buildz.cash.

## 17. Suggested building workflow

This section is advice, not an additional competition requirement.

1. Pick a problem and one core feature.
2. Choose the most suitable challenge or challenge.
3. Check SDK, wallet, network, and platform feasibility.
4. Build the smallest working end-to-end implementation.
5. Test success and important failure cases.
6. Document privacy assumptions and limitations.
7. Test setup from a fresh checkout.
8. Record a demo of up to three minutes.
9. Push the final version and capture its full commit hash.
10. Post the video and complete the submission form before the cutoff.

For beginners, consider a payment-link generator, donation flow, wallet localization contribution, or a small developer tool.

Difficulty labels describe prototype effort, not production readiness.

## 18. Instructions for Claude, Codex, or another coding assistant

You are helping a participant build a Zcash Build Weekend submission.

Treat the event rules above as constraints. The workflow below is implementation guidance.

### Establish project context

Inspect any existing repository and its README, license, developer instructions, and AGENTS.md files.

If the participant has not selected an idea, ask briefly about:

- Their preferred problem or project.
- Programming experience and preferred platform.
- Team size and available time.

Offer a small number of feasible ideas when needed. Recommend one that can produce a working demonstration before the deadline.

### Build a feasible implementation

- Choose one primary challenge or challenge.
- Define one concrete end-to-end acceptance scenario.
- Verify current primary documentation for SDKs, APIs, and wallet capabilities.
- Check platform requirements before choosing a native wallet project.
- Reuse suitable libraries and existing codebases.
- Keep the architecture appropriate for a weekend prototype.
- Use testnet or simulated funds for experimental fund-handling code.
- Make the project's Zcash integration or contribution demonstrable.
- Clearly label mocks, simulations, and unsupported features.
- Do not invent Zcash smart-contract capabilities or assume universal wallet signing support.

For the Zingo challenge, inspect both the selected app and ZingoLib before deciding where changes belong. The Nym idea specifically targets POST support in ZingoLib. Account for network metadata exposure when implementing forward or reverse name lookups.

### Make the result reviewable

- Add meaningful checks for the core flow and important failure cases.
- Test the installation and run instructions.
- Document dependencies and required configuration.
- Keep secrets out of source control and recordings.
- Explain privacy protections, metadata exposure, and trust assumptions.
- Record existing work, attribution, licenses, and significant AI assistance.
- Prepare the README and a short demo outline.
- Report what works, what was tested, and what remains incomplete.

### Prepare the handoff

Provide the participant with:

1. The working implementation.
2. Installation, run, and test commands.
3. A completed README.
4. Known limitations and attribution notes.
5. A demo outline that fits within three minutes.
6. The final repository URL and full commit hash.
7. A submission checklist.

The participant must review the work, understand the implementation, register, provide personal submission details, post the demo, and complete the official submission.

Do not claim registration, submission, organizer approval, or prize eligibility without evidence.

## 19. Final participant checklist

- [ ] Every teammate is at least 16 and registered separately on Luma.
- [ ] The team has no more than four members.
- [ ] Each participant belongs to only one team.
- [ ] The team is submitting one project in one entry option.
- [ ] The project works and meaningfully uses or contributes to Zcash.
- [ ] Judges can access the GitHub repository.
- [ ] The root README includes setup, testing, limitations, and attribution.
- [ ] Significant AI assistance and existing work are disclosed.
- [ ] Secrets and private contact details are absent from public materials.
- [ ] The demo is no longer than three minutes.
- [ ] The demo is posted in the Telegram Submission topic.
- [ ] The full final commit hash is ready.
- [ ] The website submission form is successfully completed before the deadline.
- [ ] The submission reference is saved.