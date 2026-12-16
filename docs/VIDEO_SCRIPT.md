# Demo video script (about 2 minutes)

## Before recording

- `npm run fiber -- status`: the channel says `ChannelReady` and the customer can pay at least 100 CKB. If not, close any open orders and run `npm run fiber -- rebalance 80`. Send back less than the seller side holds, which `status` also shows.
- The page footer says "Test money on a test network". If it says "Simulated payments", stop and fix `FIBER_MODE`.
- Do one full practice run.
- On `/new`, choose **Home repair**, change the time to 4 minutes and turn **Fast demo** on. The job is late about 12 seconds after the payment is held.
- Use the black bar to switch between **Seller**, **Customer** and **Staff** in one tab. Private links show in the address bar, so hide it.

## Script

| Time | Show | Say |
|---|---|---|
| 0:00 | Home page, with the sand timer running | "Every business promises a time. But customers usually pay the same when that promise is broken. LateBack makes the payment follow the promise." |
| 0:12 | New order page | "This is for any business: a repair, a parcel, a tailor. The seller sets a time and the most it will give back for being late." |
| 0:25 | Customer taps **Hold payment** | "The payment is held on Fiber in 21 parts. The seller can't touch it yet." |
| 0:40 | Countdown ends, sand falls and pieces turn orange with a return arrow | "Now it's late. Each minute, one piece returns to the customer. This demo runs one minute every three seconds." |
| 1:05 | **Staff**: tap **Use the customer's code (demo)** | "The job is done, so the customer shows their code. The clock stops and the seller gets the rest. In the demo, one button stands in for the scan." |
| 1:20 | Receipt, with **Payment proof** open | "Every part is its own Fiber hold invoice, with the status both nodes reported on testnet." |
| 1:35 | Terminal: `npm run fiber -- status` | "These are two real Fiber testnet nodes and the channel between them." |
| 1:45 | Home page, choosing **Tailoring**, then moving the "Try it" slider | "Longer jobs count in hours. Today a demo wallet pays for the customer, and our server controls the release. Next are stablecoins, real wallets and a pilot with five small businesses." |

Only say what the recording shows. Don't claim pilots, users or interviews that haven't happened.
