# devshop

![devshop workshop at sunset](public/devshop-share.png)

A single-player browser game. Start with a used notebook, $180 and a free remote agent. Build software with visual blocks, work paid shifts and turn your best releases into a business. Returning customers may ask you to change the apps they use.

## Run locally

Use Node 22.12+ or Node 24 and npm. Development was verified with Node 24.12.

```sh
npm ci
npm run dev
```

Open [http://127.0.0.1:5173/](http://127.0.0.1:5173/) or the local URL printed by Vite. If dependencies are already installed, just run `npm run dev`. Stop the server with Ctrl+C. All game services, customers, agents, addresses, transactions and infrastructure are simulated. No keys or external accounts are needed.

For a phone on the same Wi-Fi, use `npm run dev -- --host` and open Vite’s Network URL. Append `#studio` to jump straight to the editor. Saves belong to the browser and address. Use Settings → Export save and Import save to move a career between devices.

## Start a career

This build uses schema 4 in IndexedDB `devshop-v4`. Earlier saves remain untouched in their prior browser databases. The game opens to **Workspace** unless `#studio` is appended to the URL.

- **Maple Street Bakery** starts on your job board in **Workspace**. Two $4 boxes just cost the customer $4. Inspect the highlighted Charge block, try another value and watch the receipt. **Watch run** steps through the recorded decisions (with instruction cycle counts). The first perfect shift pays $95.
- **Studio** lets you drag blocks or tap a plus to insert above a block. Tap a grip and then a gap to move a stack. Use `+ and/or` for compound conditions, `%` modulo in Calculate, and the optional **Helper (`fn`) + Call helper** subroutine tab for reusable logic. Library saves reusable stacks. When an **Implementer** plan is active, you can ask them for an editable starting draft to inspect and debug. Undo reverses edits in the current session.
- **Paid shifts** run six groups through your program. At the first miss, inspect the receipt, replay the original input and publish a fix for the remaining customers. Earn 4★ to deliver. Errors and overflow reduce pay. The first successful rush at the bakery pays up to $48. Cloud for that rush costs $30 before the Web perk.
- **Practice** costs no money or game time. A shift rental is charged upfront and ends at close, even on failure. Delivery pays once. Retesting a delivered release can certify changes without a new development fee. Live traffic brings separate support work and expansion requests.
- **Hosting** is optional. Publish an accepted release on the client’s computer, rent cloud capacity nightly or reserve space on a machine you own. Operations shows forecasts, allows changes and advances to midnight. A new delivery leaves the installed release running until you publish.

## North Dock Logistics

Open **Jobs → The Broken Sorter** or pick any line in Studio. All three are available immediately. On a phone, switch between **Live view** and **Program**.

| Contract | Dispatch target | First fee | One-time efficiency bonus |
| --- | --- | --- | --- |
| The Broken Sorter | 24/30 on time, local to A and regional to B | $145 | $35 at $230 line profit |
| Afternoon Freight | 36/48 on time and $100 line profit, A limited to 10 kg | $275 | $85 at $330 |
| Last Truck Out | 42/56 on time including 9/14 rush, $200 line profit, B closed for minutes 40–69 | $430 | $155 at $420 |

The scanner runs the parcel script. The first **Send** chooses a route or holds the parcel for a retry. Check queue lengths, bay availability, deadlines or weight. Named variables and memory persist across scans and optional timer events for the run. Tap a parcel or choose **Next scan** to inspect the actual readings, then test a draft against those readings. A jam can be cleared manually or by an assigned agent with credits. Live fixes affect future scans. Finish skips ahead with the installed program.

Use **Setup** to test a computer, staging rails, a laser scanner or powered lifts for free. Upgrades can be rented per run or bought per line. A faster scanner can overload a slow lift. Use **Compare** to run two programs against the same load and hardware without intervention. Save up to six snapshots per line. A Reviewer can find a difficult shipment among the next seven nights.

Line profit belongs to North Dock. You earn the quoted fee and any efficiency bonus at 4★ or better. Publish for a share of nightly profit. On the two larger lines, beat Westbridge Systems on three 4★ nights to raise the share by two percentage points. Operations shows previous results. A missed shipment can become paid recovery work.

## Riverside Delivery Dispatch

Open **Jobs → Riverside Delivery Dispatch**. Each order runs your controller. Send a van, call a bike courier or hold the order at the depot. Van 1 is fast and carries 12 kg. Van 2 carries 28 kg. Vans can pick up staged orders in the same zone. Use the order inspector to replay a decision with the original sensor readings, memory and variables.

| Route | 4★ delivery target | First fee | One-time efficiency bonus |
| --- | --- | --- | --- |
| Morning Bakery & Café Run | 18/24 on time, including 4/6 rush, and $240 route profit | $195 | $55 at $345 profit |
| Harbor Freight Dispatch | 26/34 on time, including 7/10 rush, and $360 route profit | $360 | $110 at $500 profit |

- **Bikes** carry up to 16 kg. The first six trips on Morning Run or ten on Harbor cost $6.50 each. Further trips cost $22.50 each. Read `courierLeft` to check how many discounted trips remain.
- **Plan run** lets you practice with different hardware, cargo racks, route optimization and hybrid vans. Compare your draft with Westbridge on the same load and equipment. Rentals last one shift. Only owned upgrades can run overnight.
- **Jams** pause the clock unless an assigned agent can help. Clearing sends the two oldest staged orders by bike at the current rate. Orders too heavy for a bike expire. **Finish run** continues with the installed controller and clears any jams automatically.
- **Hosting** pays 3% of route profit on the client’s machine or 10% on your hardware or cloud. Beat Westbridge’s profit with 4★ or better on three live nights to raise the managed share to 12% from the following night. Operations estimates the next payout using the installed controller. Cloud costs $1.40 per slot per night.

## Running the business

- **Westbridge Systems** competes for local work after your first delivery. Look for regular bids on market days and occasional approaches from unhappy clients. Jobs shows how your price, reputation, experience and Business skill affect the decision. Winning reserves a contract. Deliver a 4★ shift on the named project by the end of the stated day to collect. A retest qualifies.
- **Company Ops** is optional. Program it in Studio to move installed releases, cover maintenance or pause paid agent plans. **Dry run** previews destinations, capacity warnings and changes to your cloud bill. Apply once or enable it at midnight after settlement. Client-hosted apps stay with the client.
- **Workspace** lets you name your company and revisit its history in Skills. The original notebook stays on your desk when you upgrade. Market sells desk decorations and leases the Riverside Loft Office for $480 upfront and $25 a day. The loft adds two CPU slots and 8 GB of headroom to each server and rack.
- **Skills** offers five short programming drills. Each first pass earns 40 XP and one reputation point. You can also study while other systems run.

## Life in Riverside

- Visit buildings in **Workspace** after your first delivery. Read district mail, build trust and see how one client’s growth changes demand for another. Thirty live bakery sales and a certified sorter start a morning pickup.
- After 75 live bakery sales and the morning pickup, Mara opens a second counter by North Dock. It brings extra market-day orders. Once you’ve proved the first rush and published the latest checkout, you can cover both tills the day before a market for up to $75. The $4 Maple Street boxes and $6 harbor boxes share stock. You can also leave the software running on its own.
- Market days double base shop traffic every third day. Client hosting also brings returning work. Open an update from the last accepted version, park it or pass. The theater keeps its original rules. Complete the theater or bike rentals to meet the wholesale supplier.
- **Market** sells a $140 notebook upgrade for six simultaneous requests, dedicated servers and a $3,500 rack for up to 48 requests. Owned hosting competes with paid work for resources. Gear can be sold for half price. Emergency repairs in Jobs give a no-cost way back from debt.
- Run a **Quote inbox** subscription product from the start. Compete with Westbridge on pricing and reliability for up to twelve shops. Four subscribers can request staff reports.
- Agents can cover mistakes, test drafts, clear jams and automate maintenance backups. Paid plans charge on activation and at midnight. The four milestones in Skills can be pursued in any order.

At 1× one real second advances one game minute. Next event advances the clock. Hidden tabs and open settings pause automatic time. There is no offline income.

Use one tab per game. Commands autosave locally with a backup slot. Reloading resumes paused. Settings includes save, JSON export/import and confirmed reset. Practice and undo history are temporary. Export before changing browsers, origins or devices.

## Verify

```sh
npm run check
npm test
npm run build
npm run preview
```

The static production build goes to `dist/`. The preview server normally uses a different port and a separate browser save.

## Deploy on Cloudflare Pages

Connect the repository via Git integration, select the production branch and leave the root at the repository default. Choose **None** for the framework preset and enter these [build settings](https://developers.cloudflare.com/pages/configuration/build-configuration/).

| Setting | Value |
| --- | --- |
| Build command | `npm run build` |
| Build output directory | `dist` |

This is a Vite app using Svelte. The [build image](https://developers.cloudflare.com/pages/configuration/build-image/) reads the Node version from `.node-version`. Pages provides `CF_PAGES_URL` for the link preview image. No secrets, database, server functions or custom environment variables are required.

Progress stays in the browser on the address where you played. To move a local career to the published site, export the save from Settings on the local game and import it on the new site.
