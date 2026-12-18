# LateBack: CKBoost submission draft

> **Draft. Do not paste as is.** CKBoost's rules say "Do not submit unedited AI generated content". Read each section, then say it the way you would explain it to a friend: change the wording, add your own reasons and examples, and cut anything you don't believe. Fill in every `TODO`. Places marked **[You]** need something only you know.

## Project summary

Every business promises a time, but customers usually pay the same when that promise is broken. LateBack makes the payment follow the promise. On time, the seller gets everything. Late, the money starts coming back by itself.

The customer's payment is held on Fiber, not sent. Part of it is split into 20 pieces, and one piece goes back for every full minute the job is late, or every full hour for longer jobs. When the job is done, the seller receives everything that is left. Nobody has to complain, prove it or wait for a refund.

## Team

**Team LateBack**

- Lakshmikanth (GitHub: Lakshmikanth-3): product and development
- Khalid: TODO his role, for example user research and outreach

**[You]** One line on why the two of you are building this.

## Links

- Hosted product: https://contributor-validity-probability-fingers.trycloudflare.com (real Fiber testnet payments; TODO: check the link is still the same before you submit, it changes if the laptop restarts)
- Video: TODO: upload data/video/lateback-demo.mp4 (1 min 46 s) and paste the link
- Code: https://github.com/Lakshmikanth-3/LateBack (public)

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

**First market: small service businesses in one Indian city** that already take orders on WhatsApp and promise a time: appliance and phone repair, local couriers, tailors, and freelance designers. They compete on trust, and a broken time promise is their most common complaint.

**Plan for the first 90 days**

| Weeks | Step | Target |
|---|---|---|
| 1–2 | Interview 10 business owners and 20 customers in our city, using the messages in OUTREACH.md | Confirm which trade feels the pain most |
| 3–6 | Pilot with 5 businesses from that trade. We set them up in person: one order link, a printed "On time, or your money comes back" QR badge for the counter, van or quote | 100 real orders, no fee |
| 7–12 | Each badge links to the seller's public on-time record (/sellers/name). Happy customers see it, and other businesses ask for it | 25 businesses, 1,000 orders |

**Why it can spread by itself:** every order sends a link to a customer, and every badge shows a public on-time record. Each order is an advert for the seller and for LateBack.

**Where we find businesses:** local WhatsApp trader groups, repair markets, college-area shops (students are fast early customers), and listing sites where these businesses already advertise.

**Pricing (to test in the pilot):** free during the pilot. Then 1% of what the seller receives, so LateBack only earns when the seller is paid, and it earns most when they are on time.

**Onboarding:** the seller fills in 5 fields and shares a link on WhatsApp. The customer opens it in any phone browser. Nobody installs an app.

**Main barrier:** a real customer needs a Fiber wallet holding funds. In this version a demo wallet pays for them. Next, we connect an existing Fiber wallet and price orders in the RUSD stablecoin, so prices don't move with CKB.

**[You]** Name the first area or market you would visit, and one business you already know there.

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

AI tools used: Claude Code (Anthropic), for writing and reviewing code and tests, testing the app in the browser, and drafting documents that we then edited.

**AI allowance claim:** TODO the amount, up to $20, matching what you actually paid (for example a Claude subscription for the hackathon period). Keep the receipt or invoice ready in case the organisers ask for it.
