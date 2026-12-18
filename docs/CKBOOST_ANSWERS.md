# CKBoost form answers: LateBack

Copy each section into the matching box. Edit the wording into your own words where you can.

---

## 1. Team update

**Team LateBack**

**Lakshmikanth: Product and Development**
- Came up with the idea and ran the market research: 8 interviews with 3 business owners and 5 customers in Chennai.
- Built the core system: the order rules, the payment worker, the SQLite database, and the connection to two Fiber testnet nodes using hold invoices.
- Set up and runs the live server on Azure, and handled testing on CKB testnet.

**Khalid: Frontend Developer**
- Works on the user interface: the seller, customer and staff screens, the receipt, and the public pages (For businesses, How it works, Live network, seller records and trust badges).
- Focuses on making the screens clear and easy for non-technical shop owners and customers on their phones.

**How our skills complement each other:** Lakshmikanth handles the product idea, the customer research and the payment logic on Fiber. Khalid turns that into screens that ordinary shop owners and customers can understand without knowing anything about blockchain. One of us makes sure the money moves correctly; the other makes sure people trust what they see.

---

## 2. Team name

LateBack

---

## 3. Project overview

**What we are building:** LateBack is a payment system where the payment follows the promised time. When a business promises "ready by 5 PM", the customer's payment is held on Fiber Network instead of going straight to the seller. It is split into 1 main payment and 20 small late pieces. On time, the seller receives everything. Late, one piece goes back to the customer automatically for every full late minute (or hour, for longer jobs). More than 60 minutes (or hours) late, the whole payment goes back. Nobody has to ask for a refund or argue.

**Who it is for:**
- **Small service businesses** that promise a time: phone and appliance repair shops, tailors, couriers, freelancers and kitchens. Our first market is Chennai, India.
- **Customers** who pay in advance and wait.

**What users can do:**
- **Business owners** create an order (price, promised time, late guarantee) and get three private links: seller, customer and staff, to share on WhatsApp or as a QR code.
- **Customers** open their link, see the promise and hold the payment, then watch the countdown and see pieces returning live if the job is late.
- **Staff** finish the job by entering the customer's one-time code, which stops the clock and pays the seller.
- **Everyone** gets a receipt showing where every part of the money went, with its Fiber payment hash.
- **Businesses** get a public on-time record and a printable trust badge with a QR code.

**Live on Fiber testnet:** https://lateback.centralindia.cloudapp.azure.com
**Code:** https://github.com/Lakshmikanth-3/LateBack
**Video:** https://youtu.be/lulo77VFB9E

---

## 4. Problem or pain point

Every day, businesses promise a time: "phone ready by 5", "suit ready Friday", "parcel delivered by Monday". Customers often pay in advance, but when the promise is broken, they usually still pay the full price.

**How real and frequent it is:** in our interviews with 3 business owners and 5 customers in Chennai, everyone had dealt with late jobs. Repair shops are delayed by missing spare parts, tailors miss dates in busy seasons, and couriers are delayed by traffic, weather and wrong addresses. All 5 customers had experienced missed deadlines, even when a specific date was promised.

**Why it is painful:**
- **For customers:** lost time, chasing updates, and having to contact support, ask, argue and wait to get any compensation. Often they get nothing.
- **For businesses:** frustrated customers, lost trust, and time spent explaining delays and bargaining over discounts. Their "ready by 5" costs nothing to say, so new customers have no reason to believe it.

**How people deal with it today:** there is no system. Compensation depends on the customer complaining and on the owner's mood. One owner told us they "usually explain the delay or offer a small discount". It is manual, inconsistent and unfair: a 5-minute delay and a 5-hour delay are often treated the same, and the customer has no leverage once the money is paid.

---

## 5. Value proposition

Customers get fair compensation automatically when a promise is late, without asking or arguing. Businesses get a simple way to prove their time promises are real and win customers' trust.

---

## 6. Target audience

**1. Small service businesses that promise a completion time** (first market: Chennai, India).
- **Who:** phone and appliance repair shops, tailors, local couriers and delivery services, freelancers and small kitchens that take orders and advance payments over WhatsApp or at the counter.
- **Needs:** a way to win new customers' trust in their promised time; control over how much they give back, so the guarantee stays affordable; and a simple setup with no app to install.

**2. Their customers: people who pay in advance and then wait.**
- **Needs:** fair compensation without asking or arguing; compensation that grows with the delay; and clear proof of where their money is held while they wait.

**Who is NOT our intended user (for now):**
- Large platforms and enterprises that already have their own refund and support systems.
- Jobs longer than 7 days (our payment holds support promises up to 168 hours).
- Disputes about quality rather than time. LateBack checks whether the job was on time, not how well it was done.
- Real-money users today: LateBack runs on Fiber testnet, and we will get legal advice before handling real payments.

---

## 7. Market research and size

**Research we conducted:**

**1. Interviews:** 8 people in Chennai: 3 business owners (repair shop, tailor, courier) and 5 customers.

| What we heard | How many | What we changed |
|---|---|---|
| Late jobs are common | All 8 | Confirmed the problem |
| Businesses want control over the refund amount | 2 of 3 owners | Each seller sets their own late guarantee |
| Compensation should grow with the delay | Customer 8 | One piece returns per late minute or hour |
| Customers want to know where their money is held | Customer 6 | Live channel proof on the explorer, receipts with payment hashes |
| Delays outside the business's control | Courier owner | Open question for our pilot |

**2. Product testing:** a working version on Fiber testnet, with on-time, late, very late and disputed orders, and two full end-to-end reviews.

**3. Official data:** government MSME figures (PIB; Parliament answers based on Udyam registrations).

**Market size:**

| | Who | Estimate |
|---|---|---|
| **TAM** | Small service businesses in India that take advance payments and promise a time | About 2.2 crore businesses × ₹3 lakh prepaid per year ≈ **₹6.6 lakh crore** in payments; **₹6,600 crore** a year at our 1% fee |
| **SAM** | The same businesses in Chennai: repair shops, tailors, couriers, freelancers | About 50,000 businesses × ₹3 lakh ≈ **₹1,500 crore**; **₹15 crore** a year at 1% |
| **SOM** (2–3 years) | 1% of Chennai's target businesses: 500 businesses | About **₹15 crore** in payments; **₹15 lakh** a year at 1% |

**Assumptions:**
- India has more than 7.47 crore MSMEs (PIB, May 2026). We assume about 30% are service businesses that promise a time and take advance payments.
- Tamil Nadu has about 39.5 lakh MSMEs registered on Udyam (Parliament answer, August 2024). We assume about 10% are in Chennai, and about 1 in 8 of those are in our target categories (about 50,000).
- An average of ₹3 lakh a year in advance payments per small business.
- Revenue is our planned 1% fee on what sellers receive (free during the pilot).
- SOM follows our pilot plan: 5 businesses, then 25 within 90 days, then growth through badges and WhatsApp sharing.
- These are rough bottom-up estimates to be checked during the pilot.

**Proof:**
- Interview notes and research: https://github.com/Lakshmikanth-3/LateBack/blob/main/docs/PROJECT_REPORT.md#3-market-research
- PIB MSME data: https://static.pib.gov.in/WriteReadData/specificdocs/documents/2026/may/doc2026514869801.pdf
- Tamil Nadu Udyam count: https://eparlib.nic.in/bitstream/123456789/2980151/1/AU2879_AbpcSb.pdf

---

## 8. Competition and differentiation

**What users do today:**

| Alternative | What it lacks |
|---|---|
| Cash or UPI in advance, then complain (most common) | No protection; compensation depends on arguing |
| Ad-hoc discounts from the owner | Manual and inconsistent; small and large delays treated the same |
| Pay only on completion | The business carries all the risk, so many refuse |
| Large platforms' own guarantees | Only for that platform's orders; refunds after the money moved |
| Escrow services and card chargebacks | Slow, for disputes and large deals, all-or-nothing |
| Consumer complaints | Take weeks; not worth it for small amounts |

**How LateBack is different:**
- **Automatic and proportional:** one piece returns per late minute or hour, with no claim to file.
- **The late money never reaches the seller:** it is held on Fiber and released or returned piece by piece.
- **The seller is in control:** they choose the late guarantee, so it stays affordable.
- **Works for any business with a link:** WhatsApp or QR code, no app, not tied to one platform.
- **Proof for everyone:** payment hashes on every receipt, plus a public on-time record and trust badge per business.

**Why now:**
- Fiber Network on CKB supports hold invoices, so one payment can be split into 21 parts, each settled or cancelled in under a second at almost no cost. That was too slow and costly on a normal blockchain or with cards.
- Small shops in India already take advance payments over UPI and WhatsApp, so a payment link fits how they already work.
- Stablecoin support (RUSD) is already built, so prices can stay stable once its channel is funded.

**What makes it hard to copy or replace:**
- **On-time records build up:** each business's public record and badge grow with every order, giving businesses a reason to stay and customers a reason to look for the badge.
- **Network effect:** every order sends a link to a new customer, and every badge advertises the business and LateBack.
- **Hard-to-get-right payment logic:** 21 timed held pieces per order with safe recovery after restarts, tested with real testnet payments.
- **Local trust:** we start in person in Chennai, which is slow for a large outside competitor to copy.

**Honest risks:** large platforms could add similar guarantees for their own orders, and our server currently controls when money is released (spreading that control is on our roadmap).

---

## 9. Product-market fit

LateBack addresses a clear problem: customers want confidence that a business will complete a service within the promised time, while businesses want to build trust and attract more customers.

Our initial hypothesis is that automatic compensation can make time guarantees more trustworthy. Businesses can choose a compensation limit that they can afford, while customers receive compensation without having to contact the seller or negotiate a refund.

**Evidence so far:**
- All 8 people we interviewed had dealt with late jobs.
- Customers said automatic compensation would be easier than contacting support or negotiating; one said they would prefer businesses that guarantee times and compensate for delays.
- Business owners were open to it if they control the amount, so each seller sets their own guarantee.
- The working testnet product settled every test order exactly.

**What we still need to prove:** how much compensation businesses are comfortable offering, and whether customers would actually choose a business because of this guarantee. We also want to understand concerns about payment security, delayed payments, technical complexity and the need for a Fiber wallet. We will use these findings to improve the product before starting a real-business pilot.

**How we will know it is becoming a habit:**

| Signal | What we'll measure in the pilot |
|---|---|
| Businesses keep using it | Share of pilot businesses still creating orders after 4 and 8 weeks, with no incentives |
| Part of their normal flow | Share of a business's advance-payment orders that go through LateBack |
| Customers come back | Customers who pay a second time through a LateBack link |
| The guarantee wins customers | New customers credited to the badge or on-time record; badge QR scans |
| Businesses keep promises | Each business's on-time rate improving over time |
| Value beyond free use | Businesses still using it after the pilot when the 1% fee starts |

If businesses only use it while it is free, or customers ignore the guarantee, the fit is not there yet, and we will change the product before growing.

---

## 10. Validation and traction

**1. User interviews:** 8 people in Chennai (3 business owners, 5 customers). Their feedback changed the product: sellers set their own guarantee, compensation grows per late minute or hour, and we added public proof of where the money is held.

**2. Live product on a real payment network:** https://lateback.centralindia.cloudapp.azure.com, running two Fiber nodes with a real channel on CKB testnet: https://testnet.explorer.nervos.org/transaction/0x19a7b2ed62f51ebdd36f1811db46d42c89b0d8263e8b3d7149fcf33111dc5968

**3. Real testnet payments (live stats):** 86 orders completed, 1,911 hold-invoice parts settled or cancelled on Fiber, 2,016.6 test CKB paid to sellers and 293.4 test CKB returned to customers for lateness.

| Test order | Paid to seller | Returned |
|---|---|---|
| On time, 50 CKB | 50 | 0 |
| 9 minutes late, 10 CKB guarantee | 45.5 | 4.5 |
| More than 60 minutes late | 0 | 50 |
| Disputed, 9 minutes late, 20 CKB | 18.2 | 1.8 |

**4. Reliability:** 23 automated tests pass; an end-to-end script runs real testnet orders through the live app and checks the channel balance changes exactly; a full server restart during a late order recovered by itself.

**5. Two full end-to-end reviews** of every page and flow, with every user-facing issue fixed.

**Honest status:** all 86 orders were made by our team and testers, many in the sped-up demo mode. No real businesses or customers yet. Test CKB on testnet only, with a demo customer wallet. Next: a pilot with 5 real businesses in Chennai and 100 orders.

---

## 11. User experience, onboarding and go-to-market

**Go-to-market:** our first target market will be small service businesses in Chennai, Tamil Nadu, India. We plan to start with local mobile and appliance repair shops, tailoring businesses and delivery services. These businesses frequently provide estimated completion or delivery times and communicate with customers through WhatsApp.

Our initial approach will be to visit local commercial areas, speak directly with business owners, demonstrate LateBack and onboard a small number of businesses for testing. We will begin with businesses that already accept advance payments and regularly promise customers a specific completion time. The first business we'll approach is a local mobile or appliance repair shop.

**How it spreads:** every order sends a LateBack link to a new customer; businesses display a printed trust badge with a QR code to their on-time record; links are shared on WhatsApp in one tap; pilot businesses refer nearby shops.

**How users understand it:** a For businesses page (/business), a plain-words How it works page with a diagram (/how), and a one-minute fast demo where anyone can play all three roles.

**Onboarding:**
- **Business (about 2 minutes):** press Create an order (no sign-up); fill 5 fields, or tap a ready-made example; send the customer link on WhatsApp or show the QR code, and give the staff link to whoever does the job.
- **Customer (under a minute):** open the link in any phone browser; read the promise and press Hold payment; show the one-time code when the job is done.
- **Staff:** open the staff link and scan or type the customer's code.

**Ease of use:** no app, no account and no crypto words on the main screens; plain language ("Done in 4 minutes, or money back every minute"); live countdown and returned pieces; a clear receipt; and "My orders" remembers every order on that phone.

**Next:** real customer Fiber wallets and RUSD stablecoin payments.

---

## 12. Revenue model and sustainability

**Pricing:** free during the pilot, then **1% of what the seller receives**. Amounts returned to the customer for lateness are not charged, and customers pay nothing extra. This keeps our interests aligned with businesses keeping their promises, with no monthly fee to scare away small shops.

**Possible later revenue:** an optional paid plan for busy businesses (several staff links, exports, custom badge), and integrations for platforms that want time guarantees.

**Costs today:** one small Azure server running both Fiber nodes, the web app and the worker, about **US$18 a month**. Fiber payments inside a channel cost almost nothing; on-chain CKB fees apply only when channels open or close.

**Unit economics (assumptions):**
- About ₹3 lakh a year in advance payments per business, so 1% ≈ ₹3,000 a year per business.
- About 6 active businesses cover the server cost.
- Customer acquisition cost is low: in-person onboarding in Chennai at first (our time and printed badges), then growth through customer links, badges and referrals.
- High margins, because servers and channel liquidity grow slowly compared to order volume.

**Token incentives:** none. LateBack does not depend on token rewards, airdrops or subsidies.

**Open questions:** who provides channel liquidity at scale and at what cost; whether 1% is acceptable to small businesses; possible licensing costs for holding payments in India; and whether a minimum fee is needed for very small orders.

---

## 13. Fiber use and system design

**How LateBack uses Fiber and why:** we chose Fiber because LateBack needs payments that can be held, settled or cancelled independently. Fiber's hold invoices keep the money locked until we release or cancel it. A late piece never reaches the seller, so the customer doesn't need a refund. Each order needs up to 21 payment decisions within minutes. On Layer 1, each would be a transaction with a fee and a wait. On Fiber, they settle off-chain in under a second at almost no cost.

**Main user flow:**
1. **The seller creates an order.** LateBack creates 21 hold invoices (`new_invoice`): 1 main payment and 20 late pieces, using only hashes of secrets it keeps encrypted.
2. **The customer presses Hold payment.** Their node pays all 21 (`send_payment`, checked with `get_payment`), and the clock starts once all are held (`get_invoice` reports Received).
3. **Late:** for each full late minute or hour, the worker cancels one piece (`cancel_invoice`), which returns to the customer.
4. **Done:** staff enter the customer's one-time code, and the main payment and remaining pieces are settled to the seller (`settle_invoice`).
5. **No code:** staff can say "It's done", and the customer has 5 units to answer; "Not yet" keeps the clock running.
6. **60 units late:** everything still held is cancelled back to the customer.
7. **The receipt** shows each part and its Fiber payment hash.

**How the parts work together:**
- **Web app (Next.js, TypeScript):** separate private links for seller, customer and staff.
- **API + SQLite:** records a "pay" or "return" decision per part; a trigger makes it final.
- **Worker:** the always-on clock that carries out each decision on Fiber, checking each invoice first so a restart never causes a double action.
- **Two Fiber testnet nodes (fnn v0.10.1):** customer and seller, with a direct channel funded on CKB testnet (600 CKB, block 23,408,554).

The app decides when money moves; the money only ever moves inside the Fiber channel. Limits: at most 5 open orders (Fiber allows 125 payments in flight per channel) and promises up to 168 hours.

**Proof:**
- Channel funding transaction: https://testnet.explorer.nervos.org/transaction/0x19a7b2ed62f51ebdd36f1811db46d42c89b0d8263e8b3d7149fcf33111dc5968
- Live network page: https://lateback.centralindia.cloudapp.azure.com/network
- Fiber code: https://github.com/Lakshmikanth-3/LateBack/tree/main/lib/fiber
- How it works: https://lateback.centralindia.cloudapp.azure.com/how

---

## 14. Technical implementation and roadmap

**Stack:** Next.js 16, React and TypeScript on Node.js 22; SQLite (`node:sqlite`); an always-on Node.js worker; an Azure Linux server with three systemd services and Caddy for HTTPS (configs in `deploy/`); 23 acceptance tests and an end-to-end testnet script.

**CKB and Fiber tools:**
- Fiber Network Node (fnn) v0.10.1: two testnet nodes with a direct channel.
- Fiber JSON-RPC called directly from TypeScript (no SDK): `new_invoice`, `send_payment`, `get_payment`, `get_invoice`, `settle_invoice`, `cancel_invoice`, plus `open_channel`, `list_channels` and `connect_peer` in our setup script.
- Hold invoices with sha256 payment hashes, 21 per order.
- CKB testnet: on-chain channel funding (600 CKB), Nervos faucet, explorer links in the app.
- xUDT script for the RUSD stablecoin, whitelisted in both node configs.

**What works (real, on testnet):** orders with three private links; 21 real hold invoices per order; per-minute or per-hour returns, settlement on completion and full return at the cutoff; one-time codes, "It's done" claims and seller cancellation; receipts with payment hashes, a live network page, seller records and trust badges; recovery after a full server restart; automatic channel rebalancing; 86 completed test orders.

**Mocked or incomplete:** the customer wallet is a demo node run by our team; fast demo mode speeds up time (labelled); test CKB only; demo businesses are sample data; RUSD is built but its channel is not funded; camera scanning is untested on a real phone (typing the code works); our server holds the release secrets; at most 5 open orders and 168-hour promises.

**Next:**
1. Real customer Fiber wallets.
2. Fund and switch on RUSD.
3. A pilot with 5 businesses and 100 orders in Chennai, then 25 businesses in 90 days.
4. Spread control of the release secrets.
5. More channels or nodes for more open orders.
6. Renewable holds for jobs beyond 14 days.
7. Legal advice before real money.

**Code:** https://github.com/Lakshmikanth-3/LateBack

---

## 15. Security, regulation and key risks

**Security risks and safeguards:**
- **Our server controls when payments are released:** release secrets are encrypted at rest and never sent to a browser; every decision is recorded first and made final by a database trigger. Next: spread control of the secrets.
- **Server downtime:** the worker recovers after a restart and checks each invoice before acting (tested). If it stayed offline past a hold's expiry, the money returns to the customer, not lost.
- **Leaked order links:** each role has its own private link, and the secret part sits after "#", so it never reaches server logs; public pages never show order links.
- **Attacks on the server:** Fiber RPC ports are not exposed; the site runs behind HTTPS; server login is limited to our own IP address.
- **Demo abuse:** orders capped at 100 test CKB, at most 5 open at once.
- **Fake "done" claims:** at most 3 per order without a code, and the customer can answer "Not yet".

**Other risks:** LateBack checks time, not quality; delays outside the business's control; CKB price swings (RUSD support built); channel capacity; businesses may not accept a 1% fee.

**Regulation (India first, Chennai). We need expert legal advice on:**
- Whether holding customer payments counts as payment aggregation or escrow under RBI rules (may need a licence or a licensed partner).
- Crypto tax rules for virtual digital assets, including 1% TDS on transfers.
- Fair guarantee terms under the Consumer Protection Act, 2019.
- Data handling under the Digital Personal Data Protection Act, 2023 (we store very little personal data).

**Status:** testnet only, with test CKB and no real money. We will not handle real payments until we have legal advice.
