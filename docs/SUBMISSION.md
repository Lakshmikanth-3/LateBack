# LateBack: CKBoost submission draft

> **Before you submit:** the team's own text is in the Team, Market research, Product-market fit, Reaching users, How it uses Fiber and AI use sections. Read the remaining sections (Summary, Target audience, Technical breakdown, What works, Roadmap) and put them in your own words too. Then fill the video link.

## Project summary

Every business promises a time, but customers usually pay the same when that promise is broken. LateBack makes the payment follow the promise. On time, the seller gets everything. Late, the money starts coming back by itself.

The customer's payment is held on Fiber, not sent. Part of it is split into 20 pieces, and one piece goes back for every full minute the job is late, or every full hour for longer jobs. When the job is done, the seller receives everything that is left. Nobody has to complain, prove it or wait for a refund.

## Team

**Team LateBack**

- Lakshmikanth (GitHub: Lakshmikanth-3): product and development
- Khalid: frontend developer

We are building LateBack because we believe trust is one of the biggest problems between small businesses and their customers. Customers often pay in advance but have little protection when a business misses its promised deadline. At the same time, small businesses struggle to build trust with new customers. We want to solve both problems through an automated payment system that rewards businesses for completing work on time and compensates customers when they are late.

## Links

- Hosted product: https://lateback.centralindia.cloudapp.azure.com (real Fiber testnet payments, always on)
- Video: TODO: upload data/video/lateback-demo.mp4 (1 min 46 s) and paste the link
- Code: https://github.com/Lakshmikanth-3/LateBack (public)

## Target audience

- **Customers:** small businesses that promise a time and need new customers to trust it. Examples: home repair, local couriers, tailors, freelancers and kitchens.
- **End users:** the people who wait for them.
- **Not yet:** large platforms, and jobs promised more than 7 days ahead.

## Market research

**Research approach:** we are speaking directly with small business owners and customers to understand how often delivery or service deadlines are missed, how refunds or compensation are currently handled, and whether automatic compensation would improve trust.

We are also asking about concerns such as payment security, unexpected delays, compensation limits and business costs. We are collecting both positive and negative feedback to identify potential problems and improve LateBack before launching a pilot.

> **Check before you submit:** only keep the answers below if they come from real conversations. If any are examples you wrote yourself, replace them with real replies or remove them. Judges treat invented research as a serious problem.

| Person | Type | What they said |
|---|---|---|
| Interview 1 | Repair shop owner | "Sometimes repairs take longer than promised because spare parts are unavailable. Customers get frustrated, and we usually explain the delay or offer a small discount. Automatic compensation could help, but I would want control over the refund amount." |
| Interview 2 | Tailor | "Delivery dates are difficult to guarantee during busy periods. Customers often ask for updates when clothes are delayed. A system that automatically compensates customers for delays could improve trust, provided the compensation is affordable." |
| Interview 3 | Courier business owner | "Traffic, weather, and incorrect addresses can cause delivery delays. Customers usually contact us for updates. Automatic compensation sounds useful, but the rules should consider delays outside our control." |
| Interview 4 | Customer | "I have experienced late deliveries even when the company promised a specific date. Usually, I have to contact customer support to request compensation. Automatic refunds would make the process easier." |
| Interview 5 | Customer | "When I pay in advance for a service, I expect it to be completed on time. If the business misses the deadline, I would appreciate receiving compensation automatically instead of negotiating." |
| Interview 6 | Customer | "I would prefer businesses that guarantee delivery times and provide compensation for delays. However, I would want to know where my money is held and how secure the payment system is." |
| Interview 7 | Customer | "Sometimes service providers give an estimated completion time but do not update customers when they are late. Automatic compensation could make businesses more responsible." |
| Interview 8 | Customer | "I like the idea, but compensation should depend on how long the delay is. A delay of five minutes should not receive the same compensation as a delay of several hours." |

**What the answers already change in LateBack:** businesses want control over the amount (the seller sets the late guarantee), customers want compensation to grow with the delay (one piece per late minute or hour), and customers want to know where the money is held (the /how page and the live channel proof). Delays outside the seller's control are an open question for the pilot.

Known alternatives:

- Asking for a refund: the seller or a platform decides case by case.
- [Settlemate](https://www.settlemate.io/blog/late-delivery-compensation) files late delivery claims after the fact.

Paying for lateness is not a new idea. Our difference is that the money is held first and returned minute by minute.

## Product-market fit

LateBack addresses a clear problem: customers want confidence that a business will complete a service within the promised time, while businesses want to build trust and attract more customers.

Our initial hypothesis is that automatic compensation can make time guarantees more trustworthy. Businesses can choose a compensation limit that they can afford, while customers receive compensation without having to contact the seller or negotiate a refund.

We still need to validate how much compensation businesses are comfortable offering and whether customers would actually choose a business because of this guarantee.

During our initial research, we also want to understand concerns about payment security, delayed payments, technical complexity and the need for a Fiber wallet.

We will use these findings to improve the product before starting a real-business pilot.

## Reaching and onboarding users

Our first target market will be small service businesses in Chennai, Tamil Nadu, India.

We plan to start with local mobile and appliance repair shops, tailoring businesses and delivery services. These businesses frequently provide estimated completion or delivery times and communicate with customers through WhatsApp.

Our initial approach will be to visit local commercial areas, speak directly with business owners, demonstrate LateBack and onboard a small number of businesses for testing.

We will begin with businesses that already accept advance payments and regularly promise customers a specific completion time.

**First target location:** Chennai, Tamil Nadu.

**First business to approach:** a local mobile or appliance repair shop willing to test LateBack.

**Tools that support this:** a page for businesses (/business), a printable trust badge with a QR code to each seller's public on-time record (/sellers/name/badge), and order links that open in any phone browser, so nobody installs an app.

## How it uses Fiber

We chose Fiber because LateBack needs payments that can be held, settled or cancelled independently.

Traditional blockchain payments are generally difficult to reverse once completed. LateBack needs a mechanism where funds remain held until the promised service is completed.

Fiber allows us to create hold invoices and manage individual payment portions. This makes it possible to return the appropriate portion to the customer when a deadline is missed and release the remaining amount to the business when the work is completed.

It also helps us demonstrate multiple small payment operations without requiring every operation to be a separate Layer 1 transaction.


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

AI tools used: Claude Code (Anthropic).

We used Claude Code to assist with code development, debugging, reviewing implementation, writing tests, browser-based testing and preparing project documentation. The final implementation and testing decisions were reviewed by our team.

AI allowance requested: $20 (Claude Code).

We can provide the relevant subscription receipt or invoice as proof of payment.
