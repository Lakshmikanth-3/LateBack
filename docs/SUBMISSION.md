# LateBack: CKBoost submission draft

> **Draft. Do not paste as is.** CKBoost rejects unedited AI text. Rewrite it in your own words and fill in every `TODO`.

## Project summary

Every business promises a time, but customers usually pay the same when that promise is broken. LateBack makes the payment follow the promise. On time, the seller gets everything. Late, the money starts coming back by itself.

The customer's payment is held on Fiber, not sent. Part of it is split into 20 pieces, and one piece goes back for every full minute the job is late, or every full hour for longer jobs. When the job is done, the seller receives everything that is left. Nobody has to complain, prove it or wait for a refund.

## Team

TODO: team name, members and roles

## Links

- Hosted product: https://contributor-validity-probability-fingers.trycloudflare.com (real Fiber testnet payments; TODO: check the link is still the same before you submit, it changes if the laptop restarts)
- Video: TODO: upload data/video/lateback-demo.mp4 (1 min 46 s) and paste the link
- Code access for judges: TODO (if the repository is private, invite the judges)

## Target audience

- **Customers:** small businesses that promise a time and need new customers to trust it. Examples: home repair, local couriers, tailors, freelancers and kitchens.
- **End users:** the people who wait for them.
- **Not yet:** large platforms, and jobs promised more than 7 days ahead.

## Market research

TODO: add real interview answers here (questions are in INTERVIEWS.md). Aim for 3 business owners from different trades and 5 customers.

| Person | Type | Key answer |
|---|---|---|
| TODO | | |

Known alternatives:

- Asking for a refund: the seller or a platform decides case by case.
- [Settlemate](https://www.settlemate.io/blog/late-delivery-compensation) files late delivery claims after the fact.

Paying for lateness is not a new idea. Our difference is that the money is held first and returned minute by minute.

## Product-market fit

TODO: say what the interviews showed, including anything that went against the idea.

What we plan to test: a small business offers a late guarantee it can afford, and new customers feel safer choosing it. LateBack would take a small fee on on-time orders only, so it earns when the seller keeps its promise.

## Reaching and onboarding users

1. Start with 5 small businesses in one area, from different trades.
2. Give them an "On time, or your money comes back" badge with a QR code for their quotes, vans and shop windows.
3. The seller creates an order in five fields and sends a link. Nobody installs an app.
4. Each customer who scans the badge sees the product.

**Main barrier:** a real customer needs a Fiber wallet with money in it. In this version a demo wallet pays for them.

## How it uses Fiber

Each order is 21 separate **hold invoices**: 1 main payment and 20 late pieces.

| Event | Fiber RPC |
|---|---|
| Create each part, with a hash only | `new_invoice` |
| Customer pays each part | `send_payment` |
| Check that a part is held | `get_invoice` reports `Received` |
| A full minute or hour late | `cancel_invoice` for the next piece |
| The job is done | `settle_invoice` for the main payment and unused pieces |
| 60 minutes or hours late, or the seller cancels | `cancel_invoice` for everything still held |

**Why Fiber:** a late piece never reaches the seller, so it is a return and not a refund. Each piece moves on its own, and an order needs up to 21 small payments that would be slow and costly as Layer 1 transactions.

## Technical breakdown

- **Web app and API:** Next.js and TypeScript, with separate private links for the customer, the seller and the person doing the job.
- **Worker:** an always-on process that works out what is due from saved times, so it catches up after a restart.
- **Database:** SQLite. A trigger stops a pay or return decision from ever being changed.
- **Fiber:** two `fnn` v0.10.1 testnet nodes with a direct channel.
- **Secrets:** encrypted in storage and never sent to a browser.

## What works, and what is sample data

| Part | Status |
|---|---|
| Holding, returning and paying test CKB | Real, on Fiber testnet |
| The channel between the two nodes | Real, on CKB testnet: [funding transaction](https://testnet.explorer.nervos.org/transaction/0x19a7b2ed62f51ebdd36f1811db46d42c89b0d8263e8b3d7149fcf33111dc5968), also linked live on the home page and every receipt |
| On-time order, late order, disputed claim, full return | Real, run on testnet on 16 December 2026 (UTC) |
| Worker restart during an order | Real, on testnet: the whole server was restarted during a late order on 17 December 2026 and the money was still split exactly |
| Customer wallet | A demo node run by the team |
| Businesses and jobs | Sample data |
| Time | Real minutes or hours, or a fast demo mode labelled on screen |

**Trust:** LateBack's server holds the release secrets, so users must trust it to be honest and online. If it stays offline past the hold's expiry, the money returns to the customer and the seller carries the loss.

## Roadmap

1. **Pilot:** 5 small businesses and 100 orders, with stablecoin payments and an existing Fiber wallet in place of the demo node.
2. **Less trust in the server:** research shared or independent release of the secrets.
3. **Longer promises:** Fiber holds a payment for 14 days at most, so longer jobs need a hold that can be renewed.

Payment holding may be regulated. We will get legal advice before using real money.

## AI use

TODO: confirm the list of tools (Claude Code was used) and claim the allowance (up to $20), if you want it. AI tools helped write the code, tests and this draft.
