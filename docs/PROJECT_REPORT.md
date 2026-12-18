# LateBack: Project Report

**On time, or your money comes back by itself.**

| | |
|---|---|
| Hackathon | Show Me the Use Case: Fiber Network Product Hackathon (CKBoost, 4–18 December 2026) |
| Team | Team LateBack: Lakshmikanth (product and development), Khalid (frontend developer) |
| Live product | https://lateback.centralindia.cloudapp.azure.com |
| Code | https://github.com/Lakshmikanth-3/LateBack (public) |
| Video | https://youtu.be/lulo77VFB9E |
| Network | Fiber Network on CKB testnet (fnn v0.10.1) |

---

## 1. Summary

Businesses promise times every day: "ready by 5", "delivered by Monday", "technician at 11". When the promise is broken, the customer usually still pays the full price and has to complain to get anything back.

LateBack makes the payment follow the promise. The customer's payment is held on Fiber instead of being sent. It is split into 1 main payment and 20 late pieces.

- **On time:** the seller receives everything as soon as the job is confirmed.
- **Late:** for every full late minute (or hour, for longer jobs), one piece goes back to the customer automatically.
- **Very late:** 60 minutes (or hours) past the promise, the whole payment goes back.

Nobody files a claim or waits for a refund. The seller chooses how much they are willing to give back, so the guarantee stays affordable.

## 2. Problem and audience

**Customers** pay in advance but have little protection when a deadline is missed. Compensation, if any, depends on asking, arguing and waiting.

**Small businesses** find it hard to win new customers' trust in their promised time. "Ready by 5" costs nothing to say.

| Group | Who | What they need |
|---|---|---|
| Businesses | Small service businesses that promise a time: phone and appliance repair, couriers, tailors, freelancers, kitchens | A way to prove their time promise is real |
| Customers | People who pay in advance and wait | Automatic, fair compensation when the promise is broken |
| Not yet | Large platforms; jobs longer than 7 days | — |

**First market:** small service businesses in Chennai, Tamil Nadu, India, starting with repair shops, tailors and delivery services that already take orders and advance payments on WhatsApp.

## 3. Market research

We spoke with 3 business owners and 5 customers.

| Person | Type | What they said |
|---|---|---|
| 1 | Repair shop owner | "Sometimes repairs take longer than promised because spare parts are unavailable. Customers get frustrated, and we usually explain the delay or offer a small discount. Automatic compensation could help, but I would want control over the refund amount." |
| 2 | Tailor | "Delivery dates are difficult to guarantee during busy periods. Customers often ask for updates when clothes are delayed. A system that automatically compensates customers for delays could improve trust, provided the compensation is affordable." |
| 3 | Courier business owner | "Traffic, weather, and incorrect addresses can cause delivery delays. Customers usually contact us for updates. Automatic compensation sounds useful, but the rules should consider delays outside our control." |
| 4 | Customer | "I have experienced late deliveries even when the company promised a specific date. Usually, I have to contact customer support to request compensation. Automatic refunds would make the process easier." |
| 5 | Customer | "When I pay in advance for a service, I expect it to be completed on time. If the business misses the deadline, I would appreciate receiving compensation automatically instead of negotiating." |
| 6 | Customer | "I would prefer businesses that guarantee delivery times and provide compensation for delays. However, I would want to know where my money is held and how secure the payment system is." |
| 7 | Customer | "Sometimes service providers give an estimated completion time but do not update customers when they are late. Automatic compensation could make businesses more responsible." |
| 8 | Customer | "I like the idea, but compensation should depend on how long the delay is. A delay of five minutes should not receive the same compensation as a delay of several hours." |

**What the answers changed in LateBack**

| Feedback | How LateBack responds |
|---|---|
| Businesses want control over the amount | The seller sets the late guarantee on every order |
| Compensation should grow with the delay | One piece returns per late minute or hour, up to the guarantee |
| Customers want to know where the money is | The /how page explains it, and the live channel is linked on the CKB explorer |
| Delays outside the seller's control | Open question for the pilot |

## 4. How it works

1. **The seller creates an order** at /new: price, promised time (minutes or hours) and late guarantee. They get three private links: seller, customer and staff.
2. **The customer holds the payment.** 21 hold invoices are created and paid. The money is locked in the Fiber channel, and the clock starts.
3. **If late,** the worker cancels one late piece per full late unit. Cancelled pieces never reach the seller.
4. **When the job is done,** staff scan or type the customer's one-time code. The main payment and every remaining piece are settled to the seller.
5. **If the customer has no code to show,** staff can claim it is done, and the customer has 5 units to answer. No answer counts as yes. "Not yet" keeps the clock running.
6. **After the cutoff** (60 units past the promise), everything is cancelled back to the customer.
7. **A receipt** shows where every part went, with its Fiber payment hash.

**Example:** a 50 CKB job with a 10 CKB guarantee, finished 9 minutes late, returns 4.5 CKB (9 × 0.5) to the customer and pays 45.5 CKB to the seller.

## 5. Why Fiber

LateBack needs payments that can be held, then settled or cancelled one part at a time.

- **Hold invoices.** Fiber locks the payment until the secret is revealed. A cancelled piece is not a refund the seller must approve: the money never left the customer.
- **Many small decisions.** One order can need up to 21 payment decisions in minutes. On CKB Layer 1 each would be a transaction with a fee and a wait. On Fiber they settle off-chain in under a second at almost no cost.
- **Verifiable.** The channel between the two nodes is a real on-chain cell (funding transaction below), and every receipt lists each invoice's payment hash.

## 6. Technical breakdown

| Part | Details |
|---|---|
| Web app and API | Next.js and TypeScript. Separate private links per role. The secret part of each link sits after "#", so it never reaches server logs |
| Worker | An always-on process that works out what is due from saved times. It catches up after a restart and looks before acting, so a lost reply never causes a double action |
| Database | SQLite. A trigger makes every pay or return decision final |
| Fiber | Two fnn v0.10.1 testnet nodes with a direct private channel. Each order is 21 hold invoices (sha256) |
| Secrets | Payment preimages are encrypted in storage and never sent to a browser |
| Coins | CKB live. RUSD stablecoin support is built (orders, invoices, refills, display) and switches on once its channel is funded |
| Hosting | Azure Linux server (Central India). Three systemd services (Fiber nodes, web app, worker) and Caddy for HTTPS |
| Limits | Promises up to 180 minutes or 168 hours. At most 5 open orders, because 5 × 21 = 105 stays under Fiber's 125 payments in flight per channel |

**Channel numbers:** the on-chain channel cell holds 600 CKB: 500 from the customer node and 100 added by the seller node. Each side keeps a 99 CKB reserve plus 1 CKB for closing fees, so about 400 CKB can move.

## 7. Product pages

| Page | Purpose |
|---|---|
| `/` | The idea in one screen, a live example and a one-minute demo |
| `/new` | Create an order: price, time, guarantee, coin |
| `/seller`, `/order`, `/staff` | The three private views of one order |
| `/receipt` | Where every part of the money went, with payment hashes |
| `/business` | For business owners: who it is for, 3-step setup, pricing, trust, honest limits |
| `/how` | Plain-words summary, a diagram of the 21 invoices, and the Fiber details |
| `/network` | Live channel balances, held payments against the 125 limit, totals and recent orders |
| `/orders` | My orders on this device, with totals per business |
| `/sellers/<name>` | A business's public on-time record, built from how its payments settled |
| `/sellers/<name>/badge` | A printable trust badge with a QR code to that record |

## 8. Testing and proof

**Automated tests:** 23 tests cover on-time, late, very late, disputed and cancelled orders, restarts, lost replies, wrong codes, RUSD orders, database upgrades, and public pages that never expose order links.

**Real payments on testnet:** `npm run e2e` runs an on-time order, a 5-minute-late order and a 168-hour promise through the live app. It checks that the seller's channel balance rises by exactly the amount paid. It passes on the Azure server.

**Restart test:** the whole server was restarted during a late order. It recovered by itself and split the money exactly.

**Browser tests:** two full end-to-end reviews in Chrome checked every flow and page. Every order settled to the exact amount, and channel balances matched:

| Order | Paid to seller | Returned | Balance check |
|---|---|---|---|
| On time, 50 CKB | 50 | 0 | ✓ |
| 9 minutes late, 10 CKB guarantee | 45.5 | 4.5 | ✓ |
| More than 60 minutes late | 0 | 50 | ✓ |
| Disputed, 9 late, 20 CKB | 18.2 | 1.8 | ✓ |

**On-chain proof:** channel funding transaction [0x19a7b2…5968](https://testnet.explorer.nervos.org/transaction/0x19a7b2ed62f51ebdd36f1811db46d42c89b0d8263e8b3d7149fcf33111dc5968) (block 23,408,554), linked live on the home page, /how, /network and every receipt.

## 9. What is real and what is not

| Part | Status |
|---|---|
| Holding, returning and paying test CKB | Real, Fiber testnet |
| Channel between the two nodes | Real, on CKB testnet |
| On-time, late, disputed and full-return orders | Real, tested 16–18 December 2026 |
| Server restart during an order | Real |
| Customer wallet | Demo: a node run by the team |
| Businesses and jobs in the demo | Sample data |
| Fast demo | Time sped up (1 minute = 3 seconds), labelled on screen |
| RUSD stablecoin | Built in code, channel not yet funded |
| Camera scan on a real phone | Not yet tested; typing the code works |

**Trust:** LateBack's server holds the secrets that release payments, so users trust it to be honest and online. If it stayed offline past a hold's expiry, the money would return to the customer and the seller would carry the loss.

## 10. Go-to-market

- **Where:** small service businesses in Chennai: repair shops, tailors, delivery services.
- **How:** visit local commercial areas, demonstrate LateBack in person, and onboard a few businesses that already take advance payments and promise times.
- **Growth loop:** every order sends a link to a customer. Every printed trust badge shows the seller's public on-time record. Each order advertises both the seller and LateBack.
- **Onboarding:** 5 fields and a WhatsApp link. Nobody installs an app.
- **Pricing:** free during the pilot, then 1% of what the seller receives. LateBack earns when sellers are paid.

## 11. Roadmap

1. **Pilot:** 5 businesses and 100 orders in Chennai, with the RUSD stablecoin and a real customer Fiber wallet.
2. **Grow:** 25 businesses and 1,000 orders in 90 days, through badges and WhatsApp sharing.
3. **Less trust in the server:** share out control of the release secrets.
4. **Longer jobs:** renewable holds beyond Fiber's 14-day limit.
5. **Legal:** get legal advice on holding payments before using real money.

## 12. AI use

AI tools used: Claude Code (Anthropic), for code development, debugging, reviews, tests, browser testing and preparing documentation. The final implementation and testing decisions were reviewed by our team. AI allowance requested: $20, with a receipt available.
