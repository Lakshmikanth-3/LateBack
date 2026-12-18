<div align="center">

# LateBack

**On time, or your money comes back by itself.**

A payment that follows the promised time, built on **Fiber Network** (CKB) for the CKBoost *Show Me the Use Case* hackathon.

[**Live app**](https://lateback.centralindia.cloudapp.azure.com) · [**Demo video**](https://youtu.be/lulo77VFB9E) · [**On-chain proof**](#on-chain-proof) · [**Project report**](docs/PROJECT_REPORT.md) · [**Submission**](docs/SUBMISSION.md)

[![LateBack demo video](https://img.youtube.com/vi/lulo77VFB9E/maxresdefault.jpg)](https://youtu.be/lulo77VFB9E)

*Click to watch the demo (about 4 minutes, with captions).*

</div>

| | |
|---|---|
| Live app | https://lateback.centralindia.cloudapp.azure.com (Fiber testnet) |
| Demo video | https://youtu.be/lulo77VFB9E |
| Channel funding on CKB testnet | [0x19a7b2…5968](https://testnet.explorer.nervos.org/transaction/0x19a7b2ed62f51ebdd36f1811db46d42c89b0d8263e8b3d7149fcf33111dc5968) (block 23,408,554) |
| Live network page | https://lateback.centralindia.cloudapp.azure.com/network |
| Team | Lakshmikanth (product and development), Khalid (frontend developer) |

## The idea

Every business promises a time, but customers usually pay the same when that promise is broken. LateBack makes the payment follow the promise. It works for any job with a promised time: a visit, a repair, a parcel, a finished piece of work.

The payment is held on Fiber as 21 separate hold invoices: one main payment and 20 late pieces.

- **On time:** the seller receives everything.
- **Late:** each full late minute (or hour, for longer promises) returns one piece to the customer.
- **60 units late:** everything still held returns to the customer.

Nobody has to ask for a refund or argue.

**Try it in one minute:** open the live app, press **Create an order**, tick **Fast demo**, and follow the seller, customer and staff links. The receipt shows where every part of the money went.

## Architecture

```mermaid
flowchart LR
    subgraph Users["People (phone browser)"]
        S[Seller]
        C[Customer]
        T[Staff]
    end

    subgraph Server["Azure server (Caddy HTTPS)"]
        W["Web app<br/>Next.js + API"]
        DB[("SQLite<br/>orders, parts,<br/>final decisions")]
        K["Worker<br/>(the clock)"]
    end

    subgraph Fiber["Fiber Network testnet (fnn v0.10.1)"]
        CN["Customer node"]
        SN["Seller node"]
        CN <== "payment channel<br/>600 CKB" ==> SN
    end

    L1[("CKB testnet<br/>Layer 1")]

    S & C & T -->|private links| W
    W <--> DB
    K <--> DB
    W -->|new_invoice| SN
    W -->|send_payment| CN
    K -->|settle_invoice /<br/>cancel_invoice| SN
    CN & SN -. channel funding tx .-> L1
```

- **Web app:** separate private links for the seller, the customer and staff; creates the 21 invoices and pays them from the customer node.
- **SQLite:** records a "pay" or "return" decision for each part. A database trigger makes every decision final.
- **Worker:** the always-on clock. It carries out each decision on Fiber and checks the invoice first, so a restart never acts twice.
- **Fiber nodes:** the money only ever moves inside the channel. CKB Layer 1 is touched only to open the channel.

## How an order works

```mermaid
sequenceDiagram
    autonumber
    actor Seller
    actor Customer
    actor Staff
    participant App as LateBack (web + worker)
    participant Fiber as Fiber nodes

    Seller->>App: Create order (price, promised time, guarantee)
    App->>Fiber: new_invoice x21 (1 main + 20 late pieces)
    App-->>Seller: 3 private links (seller, customer, staff)
    Customer->>App: Hold payment
    App->>Fiber: send_payment x21
    Fiber-->>App: all 21 held (get_invoice = Received)
    Note over App: clock starts
    loop each full late minute or hour
        App->>Fiber: cancel_invoice (1 piece)
        Fiber-->>Customer: piece returned
    end
    alt Job done
        Staff->>App: Enter customer's one-time code
        App->>Fiber: settle_invoice (main + remaining pieces)
        Fiber-->>Seller: paid
    else 60 units late
        App->>Fiber: cancel_invoice (everything still held)
        Fiber-->>Customer: full payment returned
    end
    App-->>Customer: Receipt with every Fiber payment hash
```

```mermaid
flowchart TD
    A[Order created] --> B[Customer holds payment<br/>21 hold invoices locked]
    B --> C{Job finished<br/>on time?}
    C -- Yes --> D[Seller receives 100%]
    C -- No --> E[1 piece returns per<br/>full late minute or hour]
    E --> F{Finished before<br/>60 units late?}
    F -- Yes --> G[Seller receives the rest]
    F -- No --> H[Customer gets everything back]
```

## On-chain proof

Everything runs on real Fiber testnet nodes with a channel funded on CKB testnet.

| Proof | Link |
|---|---|
| Channel funding transaction (600 CKB cell, block 23,408,554) | [testnet.explorer.nervos.org/transaction/0x19a7b2…5968](https://testnet.explorer.nervos.org/transaction/0x19a7b2ed62f51ebdd36f1811db46d42c89b0d8263e8b3d7149fcf33111dc5968) |
| Live channel balances and held payments | https://lateback.centralindia.cloudapp.azure.com/network |
| Live numbers (JSON) | https://lateback.centralindia.cloudapp.azure.com/api/stats |
| Every receipt | Lists each part (paid or returned) with its Fiber payment hash |
| Fiber code | [lib/fiber/](lib/fiber/) |

**Testnet results so far:** 86 finished orders, 1,911 settled payment parts, 2,016.6 CKB paid to sellers and 293.4 CKB returned to customers for lateness.

> Fiber payments inside a channel are off-chain, so individual hold invoices do not appear on the explorer. The explorer proves the channel; the receipts and `/network` prove each payment.

## Why it needs Fiber

- **The money moves while the job runs.** An order is 21 hold invoices: one main payment and 20 late pieces. Each late minute or hour, one piece is called off and goes back to the customer. That is up to 21 payment decisions per order. On Layer 1 each would be a slow, paid transaction; on Fiber they are instant and almost free.
- **A late piece never reaches the seller.** A hold invoice keeps the money locked until LateBack releases or cancels it, so a returned piece is not a refund the seller must agree to. Cards and bank transfers can only refund after the money has moved.
- **Anyone can check it.** The two nodes share a real channel on CKB testnet. Its funding transaction is linked live on the home page and on every receipt, next to each invoice's payment hash.

## Pages

| Page | What it is for |
|---|---|
| `/` | The idea in one screen, a live example and a one-minute demo |
| `/new` | A seller creates an order: price, promised time, late guarantee, CKB or RUSD |
| `/seller`, `/order`, `/staff` | The three private views of one order, each opened by its own link |
| `/receipt` | Where every part of the money went, with each Fiber payment hash |
| `/business` | For businesses: who it is for, 3-step setup, pricing, why customers trust it, honest limits |
| `/sellers/<name>/badge` | A printable trust badge: the seller's promise, live on-time rate and a QR code to their record |
| `/how` | How LateBack uses Fiber hold invoices, with a diagram and the channel numbers |
| `/network` | Live channel balances, held payments against Fiber's 125 limit, and the latest finished orders |
| `/orders` | My orders: every order opened on this device, with a seller summary |
| `/sellers/<name>` | A business's public on-time record, built from how its payments settled |

## Repository structure

```
app/            Next.js pages and API routes (one folder per page, see "Pages" above)
  api/          orders, order actions, network, stats, seller records
components/     shared screens: order views, demo, proof panel, page links
lib/            the core
  rules.ts        the time rules as pure functions
  orders.ts       works out what is due and records "pay" or "return" for each part
  reconcile.ts    carries out those decisions on Fiber, safely after any restart
  db.ts           SQLite schema; a trigger makes every decision final
  secrets.ts      encrypts payment preimages at rest
  stats.ts        public numbers for /network and seller records
  fiber/          the connection to the two Fiber nodes (RPC, coins, refills)
worker/         the always-on clock that moves the money
scripts/        fiber.ts (set up and run the nodes), e2e.ts (real testnet run), host.ts, setup-env.ts
tests/          23 acceptance tests against a pretend Fiber node
deploy/         the real Azure server configs: three systemd services and Caddy for HTTPS
docs/           project report, submission, interviews, outreach messages, video script
```

## Run it

Needs Node 22.18 or newer.

```
npm install
npm run setup      # creates .env with fresh secrets
npm run build
npm start          # terminal 1: http://localhost:3000
npm run worker     # terminal 2: the clock; nothing moves without it
```

Every payment is a real payment on Fiber testnet, so set up the two nodes below before creating an order.

Tests: `npm test`. They use a pretend Fiber node from `tests/`, which the app itself never loads. With the app, worker and nodes running, `npm run e2e` runs an on-time order, a late order and a 7-day promise through the real API and checks that the seller's channel balance rose by exactly the amount paid.

## Set up Fiber testnet

```
npm run fiber -- init      # downloads fnn v0.10.1, creates two wallets, prints their addresses
npm run fiber -- start     # terminal 3: runs both nodes
npm run fiber -- status    # balances, nodes and channel
npm run fiber -- channel   # opens a 500 CKB channel once the wallets are funded
```

1. Fund both addresses at https://faucet.nervos.org: at least 600 CKB for the customer and 200 CKB for the seller.
2. Run `channel`. It opens the channel and proves it with a 0.01 CKB payment.
3. Run `npm run e2e`.

Orders move money one way. When the demo customer has less than 110 CKB and no order is open, the worker makes the seller node pay it back over Fiber. To do it by hand: `npm run fiber -- rebalance 200`.

## What is real

| Part | Status |
|---|---|
| Order rules, worker recovery, codes, receipts | Built. 23 acceptance tests pass against the pretend node in `tests/` |
| Fiber connection | Built for fnn v0.10.1. Two real nodes with a direct 500 CKB testnet channel |
| Holding, returning and paying real testnet CKB | Real. On 16 December 2026 (UTC), `npm run e2e` passed on testnet with one on-time order (10 CKB paid) and one order 5 minutes late (0.5 CKB returned, 9.5 CKB paid). The seller's channel balance rose by exactly the amount paid both times. An order that never arrived also returned all 50 CKB at the cutoff. An order the customer disputed (the button now says "Not yet") also passed (6 minutes late, 0.6 CKB returned, 9.4 CKB paid). A promise 168 hours ahead was also held and then confirmed early. No testnet order has run for hours in real time. On 17 December 2026 the whole server was restarted during a late order: it caught up and returned exactly 2 of 10 CKB for 20 late minutes |
| Code scan | Works in Chrome with a fake camera feed showing the code. Not yet tried on a real phone |
| Customer wallet | A demo node run by the team |
| Businesses and jobs | Sample data. The seller types its own business name, and nobody checks it |
| Time | Promises up to 180 minutes or 168 hours ahead. Fast demo mode (1 minute or hour = 3 seconds) is labelled on screen |

## Fiber limits checked (v0.10.1)

| Question | Answer |
|---|---|
| Longest hold | A hold ends at the earlier of the invoice `expiry` and the payment's own expiry (160 minutes to 14 days). We set `expiry` to promised time + 60 units cutoff + 5 units answer time + 2 h margin, where a unit is a minute or an hour. The payment lasts 12 h longer than that, and at least 24 h. This is why promises stop at 168 hours |
| Payments held at once | 125 per channel, so at most 5 open orders of 21 parts. A long promise keeps its place until it ends |
| Smallest payment | No minimum by default |
| Channel reserve | 99 CKB locked on each side, plus 1 CKB for closing fees |
| Channel size, explained | The on-chain channel cell holds 600 CKB: 500 from the customer node and 100 the seller node adds when it accepts. Each side keeps its 99 CKB reserve and 1 CKB fee, so about 400 CKB can move. That is the total the live panel shows |

## Trust and limits

- LateBack's server holds the secrets. A dishonest server could release a payment early. If it stays offline past the hold expiry, the money returns to the customer and the seller loses the sale.
- LateBack checks time, not quality. The customer's code only says the job is done.
- Phone location can be faked, and an unanswered "It's done" favours the seller.
- Anyone who can open the site can create orders that spend the demo node's test CKB. Keep `MAX_PRICE_CKB` low when hosting. At most 2 real-time orders can be open at once (`MAX_LONG_ORDERS`), so long promises cannot block the fast demo.

## Design choices

- SQLite, not a database server. The web app and worker must therefore run on the same machine.
- The promised time is set in minutes or hours and counted from when every part is held.
- The seller's staff can say "It's done" without a code at most 3 times per order.

## Hosting

Live at https://lateback.centralindia.cloudapp.azure.com, on one small Linux server on Azure (Central India). The exact configs are in [deploy/](deploy/): three systemd services run the two Fiber nodes, the web app and the worker, and Caddy provides HTTPS.

The app needs one always-on machine with a lasting disk, because the Fiber nodes must stay online and keep their channel. On a single computer, `npm run host` runs the nodes, the web app and the worker together.

- Copy `.env`, `fiber/` and `data/` to the machine, and stop the old copy first. Running the same wallets in two places can lose the channel's money.
- Expose only the web app, behind HTTPS; phones block the camera without it. Never expose ports 8227 or 8237.

## License

[MIT](LICENSE)
